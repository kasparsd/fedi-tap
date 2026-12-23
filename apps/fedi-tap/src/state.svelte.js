// The app's reactive state and everything that changes it. Components read `app` and call the
// functions below; the protocol itself lives in lib/ and knows nothing about the page.

import { tick } from "svelte";
import {
  activityKey,
  addressNetwork,
  backendFor,
  can,
  forgetAccounts,
  handleLink,
  networkOf,
  previewLink,
  viewOnlyLink,
} from "./lib/backend.js";
import {
  countCharacters,
  countGraphemes,
  isImage,
  kindProblem,
  knownLanguage,
  MAX_IMAGES,
  megabytes,
  replyChoices,
  stricterVisibility,
  tooLarge,
  usableVisibility,
  VISIBILITIES,
  withLink,
} from "./lib/compose.js";
import { ACTIONS, DRAFTS_KEY, TAB_KEY, VISIBILITY_KEY } from "./lib/constants.js";
import { clear, during, action as traceAction } from "./lib/debug/trace.js";
import { actorForHandle, repostable } from "./lib/discovery.js";
import { applySwaps, handlesIn, undoSwaps } from "./lib/handles.js";
import { openLink } from "./lib/open.js";
import { Problem, problemOf } from "./lib/problem.js";
import { isStale, refreshProfile } from "./lib/refresh.js";
import { canResize, resizeImage } from "./lib/resize.js";
import { setRequestSignal } from "./lib/signal.js";
import { authorize, completeSignIn } from "./lib/signin.js";
import {
  forgetUnusedClient,
  readStore,
  resetStore,
  STORE_KEY,
  saveStore,
  useStore,
  withAccount,
} from "./lib/store.js";
import { checkSupport } from "./lib/support.js";
import { randomString } from "./lib/token.js";
import { httpsUrl, parseHandle, protocolLink, sharedLink } from "./lib/url.js";

// Each message section has a status line (always in the page, so it is announced) and a slot for
// one problem. The ids tie the markup to focus handling and `aria-describedby`.
export const SLOTS = {
  auth: { status: "status", error: "error" },
  lookup: { status: "lookup-status", error: "lookup-error" },
  actions: { status: "action-status", error: "action-error" },
  sheet: { status: "sheet-status", error: "sheet-error" },
  reply: { status: "reply-status", error: "reply-error" },
  post: { status: "post-status", error: "post-error" },
  reauth: { status: "reauth-status", error: "reauth-error" },
};
const EMPTY = { status: "", problem: null };
// A draft is what a composer holds: the words, the images, the language ("" is not set) and the visibility
// chosen for it (null until one is).
// `key` is the idempotency key of a send in flight or just failed: it stays until the draft changes, so
// sending the same draft again can't post it twice.
// A new post is written for every connected account: `off` lists the accounts it isn't for, `texts` the
// words an account has written separately instead of the shared ones, and `swaps` the handles it names
// differently ({ actor: { handle: replacement } }); all keyed by actor.
const blankDraft = () => ({
  text: "",
  images: [],
  language: "",
  visibility: null,
  key: null,
  off: {},
  texts: {},
  swaps: {},
});
const TABS = ["react", "post"];
const NO_NOTE = { text: "", unseen: false };
const REACH_VALUES = VISIBILITIES.map((choice) => choice.value);

function savedTab() {
  try {
    const saved = localStorage.getItem(TAB_KEY);
    return TABS.includes(saved) ? saved : "react";
  } catch {
    return "react";
  }
}

function savedVisibility() {
  try {
    const saved = localStorage.getItem(VISIBILITY_KEY);
    return REACH_VALUES.includes(saved) ? saved : null;
  } catch {
    return null;
  }
}
class AppState {
  // In the order they were connected, which is the order everything lists them in.
  accounts = $state.raw([]);
  // What each account made of the loaded link, by actor: `{ status: "loading" | "ready" | "failed", object,
  // problem }`. Post ids belong to an account's own server, so each account reads the link itself.
  lanes = $state.raw({});
  // The loaded post or profile as the card shows it: the first answer that arrived. Raw, so a slow task can
  // tell it is still the same object. `cardActor` is the account that read it.
  resolved = $state.raw(null);
  cardActor = $state.raw(null);
  // The link that was opened to get `resolved`. The post is stale once the field no longer holds it.
  resolvedFor = $state.raw("");
  get stale() {
    return Boolean(this.resolved) && !this.opening && this.targetValue.trim() !== this.resolvedFor;
  }
  unsupported = $state.raw(null);
  // The listed posts of the loaded post's author or the loaded profile: `{ owner, items, next }`,
  // where `owner` is the `outbox` of the target they belong to.
  outbox = $state.raw(null);
  // The post or profile a shared link names, read without an account, to show before sign-in.
  preview = $state.raw(null);

  // The link field and the sign-in field.
  targetValue = $state.raw("");
  // Signed out: the link a preview was asked for, which keeps the plain card when there is none.
  previewFor = $state.raw("");
  // The link whose loading has finished, opened or not: its discovery traces can be shown.
  looked = $state.raw("");
  targetInvalid = $state.raw(false);
  targetDescribedBy = $state.raw(null);
  accountValue = $state.raw("");
  accountInvalid = $state.raw(false);
  profileLinkMode = $state.raw(false);

  // The two things to do, as tabs: "react" (open a post or profile and act on it, replying included) and
  // "post" (a new post, with no reference). Both panels stay in the page, so a draft and the loaded post
  // survive a switch. A reply and a new post each keep their own draft.
  tab = $state.raw("react");
  // The account whose Reply was pressed, while its form is open; null when none is. One reply is open at a time.
  replyFor = $state.raw(null);
  get replyOpen() {
    return this.replyFor !== null;
  }
  drafts = $state.raw({ reply: blankDraft(), post: blankDraft() });
  // The visibility of the last new post sent from this browser; null before the first.
  lastVisibility = $state.raw(savedVisibility());
  imageNotes = $state.raw({ reply: NO_NOTE, post: NO_NOTE });
  // What a composer says about a draft brought back from an earlier visit, while it offers to discard it.
  restored = $state.raw({ reply: "", post: "" });

  // The running task, if any: controls are off and the pressed button says what it is doing.
  // `showProgress` and `slow` turn on after a delay, so a quick request shows nothing extra.
  task = $state.raw(null);
  showProgress = $state.raw(false);
  slow = $state.raw(false);

  messages = $state.raw(Object.fromEntries(Object.keys(SLOTS).map((name) => [name, EMPTY])));
  // Finished actions, by account, target and kind. Replaced as a whole on change.
  done = $state.raw({});

  accountsOpen = $state.raw(false);
  // The search for who a mention is on an account's network: its state, and whether its dialog is open.
  finder = $state.raw(null);
  finderOpen = $state.raw(false);
  removing = $state.raw(null);

  get busy() {
    return this.task !== null;
  }

  get busySection() {
    return this.task?.section ?? null;
  }

  get busyKey() {
    return this.task?.key ?? null;
  }

  get busyLabel() {
    return this.task?.label ?? "";
  }

  // Opening a link: what is on screen waits (dimmed, not clickable) until the new link arrives.
  get opening() {
    return this.task?.key === "open";
  }

  /** The accounts that can be used: the others have to be connected again. */
  get usable() {
    return this.accounts.filter((account) => !account.needsReauth);
  }

  /** True when there are accounts and every one has to be connected again. */
  get reauth() {
    return this.accounts.length > 0 && this.usable.length === 0;
  }

  get view() {
    if (this.unsupported) return "unsupported";
    if (!this.accounts.length) return "signed-out";
    return this.resolved ? "loaded" : "ready";
  }

  get title() {
    switch (this.view) {
      case "unsupported":
        return this.unsupported.heading;
      case "loaded":
      case "ready":
        return this.tab === "post" ? "New post" : "Open a post or profile";
      default:
        return "Connect account";
    }
  }
}

export const app = new AppState();

let liveSection = null;
let liveMessage = "";
// The control that opened the Accounts sheet, which gets focus back when it closes.
let sheetOpener = "";

// --- Small helpers the components use -------------------------------------------------------------

const byId = (id) => document.getElementById(id);

/** True while the pressed button with this key is the one that is working. */
export const isBusy = (key) => app.busyKey === key;

/** True while a task of this section runs, so its field keeps its value but can't be edited. */
export const locked = (section) => app.busy && app.busySection === section;

/** The button label for an action. */
export function actionLabel(name) {
  return ACTIONS[name].idle;
}

/** The labels of an action, as what it returned words them: a follow is either a request or done. */
const labelsFor = (name, result) =>
  result?.immediate ? { ...ACTIONS[name], ...ACTIONS[name].immediate } : ACTIONS[name];

/** What the button reads once the action is sent. */
export function doneLabel(name, result) {
  return labelsFor(name, result).done ?? ACTIONS[name].idle;
}

const accountOf = (actor) => app.accounts.find((account) => account.actor === actor) ?? null;

/** What an account made of the loaded link, as the row of its actions shows it. */
export const laneOf = (actor) => app.lanes[actor];

/**
 * Whether an account couldn't open the link only because it lives on another network: its server found
 * nothing (or couldn't load an address that is another network's), no account of its network did better,
 * and one elsewhere opened it.
 */
export function elsewhereOnly(account) {
  const problem = app.lanes[account.actor]?.problem;
  const owner = addressNetwork(app.resolvedFor);
  const foreign = owner !== undefined && owner !== networkOf(account);
  if (!problem?.notFound && !(problem?.unloaded && foreign)) return false;
  const opened = app.accounts.filter((each) => app.lanes[each.actor]?.status === "ready");
  return opened.length > 0 && opened.every((each) => networkOf(each) !== networkOf(account));
}

/** The post or profile an account acts on: its own server's view of the loaded link. */
const targetOf = (actor) => app.lanes[actor]?.object ?? null;

/** The selector of a control in an account's row, which is where focus goes back to. */
const laneControl = (actor, name) =>
  document.querySelector(`[data-lane="${CSS.escape(actor ?? "")}"] [data-action="${name}"]`);

/** What an action already sent for the loaded link by this account returned, if any. */
export function sentFor(actor, action) {
  const object = targetOf(actor);
  return object ? app.done[activityKey(actor, object, action)] : undefined;
}

/** Why an account can't use an action on the loaded post, or "" when it can. */
export function lockedReason(actor, name) {
  const object = targetOf(actor);
  if (!object || object.isActor) return "";
  if (name === "repost" && !repostable(object)) {
    if (object.visibility === "private")
      return "Only the author’s followers can see this post, so it can’t be reposted.";
    if (object.visibility === "direct")
      return "Only the people it mentions can see this post, so it can’t be reposted.";
    return "This post doesn’t say who can see it, so FediTap can’t repost it.";
  }
  if (name === "reply" && !object.visibility) {
    return "This post doesn’t say who can see it, so FediTap can’t reply to it safely.";
  }
  return "";
}

/**
 * A tap on an action that can't be used says why, in the status line and the pill. The line is cleared
 * first, so a second tap shows the pill and announces the reason again.
 */
export async function explainLocked(actor, name) {
  const reason = lockedReason(actor, name);
  if (!reason || app.busy) return;
  clearMessages("actions");
  await tick();
  setMessage("actions", { status: reason });
}

// --- Messages --------------------------------------------------------------------------------------

function setMessage(section, patch) {
  app.messages = { ...app.messages, [section]: { ...app.messages[section], ...patch } };
}

function clearMessages(section) {
  setMessage(section, EMPTY);
}

function showProblem(section, failure, title, actions) {
  setMessage(section, { problem: problemOf(failure, title, actions) });
}

function fail(section, title, cause) {
  clearMessages(section);
  showProblem(section, new Problem(title, cause, { actions: [] }));
}

/** Updates the status line of the running task, e.g. while the token is renewed. */
function say(text = liveMessage) {
  if (liveSection) setMessage(liveSection, { status: text });
}

// --- Focus -----------------------------------------------------------------------------------------

function focusFirst(...candidates) {
  for (const candidate of candidates) {
    if (!candidate || candidate.closest("[hidden]")) continue;
    candidate.focus({ preventScroll: true });
    if (document.activeElement === candidate) return;
  }
}

async function focusProblem(section) {
  await tick();
  byId(SLOTS[section].error)?.querySelector("[role=alert]")?.focus();
}

// After a task, focus must not fall to the page behind the Accounts sheet or onto a control that is off.
export async function settleFocus() {
  await tick();
  const active = document.activeElement;
  if (active && active !== document.body && !active.matches(":disabled")) return;
  if (app.accountsOpen) return;
  // The visible panel's field first: the other panel is hidden and can't take focus.
  if (app.tab === "post") focusFirst(byId("post-text"));
  else if (app.replyOpen) focusFirst(byId("reply-text"));
  else {
    const enabled = [...document.querySelectorAll("[data-controls] button:not(:disabled)")];
    focusFirst(...enabled, byId("post-url"), byId("account-settings"));
  }
}

// --- Accounts and the page address -------------------------------------------------------------------

function refresh() {
  app.accounts = Object.values(readStore().accounts);
  // What belonged to an account that is gone goes with it.
  const kept = Object.fromEntries(Object.entries(app.lanes).filter(([actor]) => accountOf(actor)));
  if (Object.keys(kept).length !== Object.keys(app.lanes).length) app.lanes = kept;
  if (app.replyFor && !accountOf(app.replyFor)) app.replyFor = null;
  if (app.cardActor && !accountOf(app.cardActor)) app.cardActor = null;
  return app.accounts;
}

// Accounts already refreshed, or being refreshed, since the page loaded.
const refreshed = new Set();

// Shows what a refresh saved. Under a loaded post only the photo changes: new links to the server
// would move the buttons, so they wait for the next time the accounts are read.
function showRefreshed(actorId) {
  if (!app.resolved && !app.busy) {
    refresh();
    return;
  }
  const saved = readStore().accounts[actorId];
  if (!saved) return;
  // The photo, and what the composer works from (the account's default visibility and the server's limits),
  // which move nothing on screen under a post; a choice already made in a draft is not touched.
  app.accounts = app.accounts.map((account) =>
    account.actor === actorId
      ? { ...account, avatar: saved.avatar, visibility: saved.visibility, limits: saved.limits }
      : account,
  );
}

/**
 * Reads an account's details again in the background, once per page load: no busy state and no
 * message, whatever happens.
 */
export async function refreshDetails(actorId) {
  if (refreshed.has(actorId)) return;
  refreshed.add(actorId);
  try {
    if (await during("Refresh a saved profile", () => refreshProfile(actorId, backendFor)))
      showRefreshed(actorId);
  } catch {
    // The saved details stay, and the next page load tries again.
  }
}

function setTarget(target, local = true) {
  const url = new URL(location.href);
  url.searchParams.set("url", target.href);
  history.replaceState(local ? { local: true } : null, "", url);
  app.targetValue = target.href;
}

function dropTargetParam() {
  const url = new URL(location.href);
  if (!url.searchParams.has("url")) return;
  url.searchParams.delete("url");
  history.replaceState(null, "", url);
}

function resetPreview(keepMessages = false) {
  app.resolved = null;
  app.cardActor = null;
  app.lanes = {};
  app.outbox = null;
  app.replyFor = null;
  dropReplyDrafts();
  // A reply belongs to its post; a new post does not.
  setDrafts({ ...app.drafts, reply: blankDraft() });
  clearImageNote("reply");
  setRestored("reply", "");
  clearMessages("reply");
  if (!keepMessages) {
    clearMessages("actions");
    clearMessages("lookup");
  }
}

// --- Running a task ----------------------------------------------------------------------------------

const PROGRESS_DELAY = 150;
const SLOW_DELAY = 5000;

/** Stops the running task if it can be cancelled (opening a link, looking up an account). */
export function cancelTask() {
  if (app.task?.cancellable) app.task.controller.abort();
}

/**
 * Runs one task with the page's controls off. Every task shows itself the same way: the pressed
 * button (`key`) says what it is doing in `busyLabel`, a thin progress bar under the header appears
 * after a short delay, screen readers hear `announce`, and after a few seconds a notice says the
 * server is slow (with Cancel when `cancellable`). A failure becomes an alert in the section. The
 * input of a form keeps its value and focus: it turns read-only and its buttons aria-disabled while
 * the request is in flight, never disabled. `task` gets `{ signal }`, aborted when cancelled.
 */
async function runTask(
  section,
  message,
  task,
  { key, busyLabel, announce, title, actions, cancellable = false, trace = "Action" } = {},
) {
  if (app.busy) return false;
  const controller = new AbortController();
  app.task = {
    section,
    key: key ?? null,
    label: busyLabel ?? "",
    announce: announce ?? busyLabel ?? "",
    cancellable,
    controller,
  };
  setRequestSignal(cancellable ? controller.signal : null);
  const endTrace = traceAction(trace);
  const timers = [
    setTimeout(() => {
      app.showProgress = true;
    }, PROGRESS_DELAY),
    setTimeout(() => {
      app.slow = true;
    }, SLOW_DELAY),
  ];
  clearMessages(section);
  setMessage(section, { status: message });
  liveSection = section;
  liveMessage = message;
  // Cancelled by the person: no problem to show, and a request that still finished is dropped.
  const cancelled = () => {
    setMessage(section, { status: "Cancelled." });
    return false;
  };
  try {
    const result = await task({ signal: controller.signal });
    if (controller.signal.aborted) return cancelled();
    setMessage(section, { status: result ?? "" });
    return true;
  } catch (failure) {
    if (controller.signal.aborted) return cancelled();
    setMessage(section, { status: "" });
    showProblem(section, failure, title, actions);
    try {
      // An account whose session ended shows its own reconnect card in its row; a draft written for it stays.
      refresh();
      // The reconnect card says it already; don't repeat it as this task's error.
      if (failure?.sessionEnded) clearMessages(section);
    } catch {
      resetPreview(true);
    }
    return false;
  } finally {
    endTrace();
    for (const timer of timers) clearTimeout(timer);
    setRequestSignal(null);
    app.showProgress = false;
    app.slow = false;
    app.task = null;
    liveSection = null;
  }
}

// Refreshes the token while telling the person, so a 401 never needs another tap.
function withSession(actorId, task) {
  return withAccount(actorId, backendFor, (account, renew) =>
    task(account, async () => {
      say("Reconnecting…");
      await renew();
      say();
    }),
  );
}

// --- Clipboard ---------------------------------------------------------------------------------------

/** The clipboard's text, or null when reading it is denied or unavailable: the person types instead. */
async function readClipboard() {
  try {
    return (await navigator.clipboard.readText()).trim();
  } catch {
    return null;
  }
}

// --- Sign in -----------------------------------------------------------------------------------------

export function onAccountInput(value) {
  app.accountValue = value;
  if (!app.accountInvalid) return;
  app.accountInvalid = false;
  clearMessages("auth");
}

export async function useProfileLink() {
  app.profileLinkMode = true;
  app.accountValue = "";
  app.accountInvalid = false;
  clearMessages("auth");
  await tick();
  byId("account-input")?.focus();
}

/** Fills the account field from the clipboard. Connect leaves the page, so that stays the person's tap. */
export async function pasteAccount() {
  if (app.busy) return;
  const previous = app.accountValue;
  const copied = await readClipboard();
  if (app.busy || app.accountValue !== previous) return;
  if (!copied) {
    if (copied === "") fail("auth", "Nothing to paste.", "Copy your account address first.");
    else fail("auth", "Can’t paste.", "Type it instead.");
    app.accountInvalid = true;
    byId("account-input")?.focus();
    return;
  }
  onAccountInput(copied);
  await tick();
  byId("continue")?.focus();
}

export async function submitSignIn() {
  if (app.busy) return;
  app.accountInvalid = false;
  const started = await runTask(
    "auth",
    "",
    () =>
      authorize(app.accountValue.trim(), {
        target: app.targetValue.trim(),
        profileLinkOnly: app.profileLinkMode,
      }),
    {
      key: "continue",
      busyLabel: "Looking up…",
      cancellable: true,
      title: "Couldn’t connect",
      actions: (problem) =>
        problem.offerProfileLink ? [{ label: "Use profile link", run: useProfileLink }] : [],
      trace: "Sign in",
    },
  );
  if (started) return;
  app.accountInvalid = true;
  byId("account-input")?.focus();
}

export function reauthenticate(actor) {
  const account = accountOf(actor);
  if (!account) return;
  flushDrafts();
  void runTask(
    "reauth",
    "",
    () => authorize(account.actor, { target: app.targetValue.trim(), reconnect: account }),
    {
      key: `reauth:${actor}`,
      busyLabel: "Looking up…",
      cancellable: true,
      title: "Couldn’t reconnect",
      actions: [{ label: "Try again", run: () => reauthenticate(actor) }],
      trace: "Reconnect",
    },
  );
}

// --- Accounts sheet ----------------------------------------------------------------------------------

/** Opens the dialog. `keepMessages` is for a failed return from sign-in. */
export async function openAccountsSheet(keepMessages = false) {
  if (app.busy && !keepMessages) return;
  if (!keepMessages) {
    clearMessages("sheet");
    clearMessages("auth");
  }
  sheetOpener = document.activeElement?.id ?? "";
  app.accountsOpen = true;
  if (keepMessages) return;
  await tick();
  byId("account-list")?.querySelector("button")?.focus();
}

export function closeAccountsSheet() {
  if (!app.busy) app.accountsOpen = false;
}

export function accountsClosed() {
  app.removing = null;
  focusFirst(byId(sheetOpener), byId("account-settings"), byId("account-input"));
}

export async function askRemove(actorId) {
  if (app.busy) return;
  const account = app.accounts.find((item) => item.actor === actorId);
  if (!account) {
    // Removed in another tab: show what is left instead of asking about a ghost.
    try {
      refresh();
    } catch {
      resetPreview();
    }
    return;
  }
  app.removing = account.actor;
  await tick();
  byId("remove-cancel")?.focus();
}

export async function cancelRemove() {
  if (app.busy) return;
  const actorId = app.removing;
  app.removing = null;
  await tick();
  byId("account-list")
    ?.querySelector(`[data-remove="${CSS.escape(actorId)}"]`)
    ?.focus();
}

export async function confirmRemove() {
  if (app.busy) return;
  const actorId = app.removing;
  app.removing = null;
  if (!actorId) return;
  const removed = await runTask(
    "sheet",
    "",
    async () => {
      // What was asked for the account goes with it.
      clear();
      await forgetAccounts(app.accounts.filter((account) => account.actor === actorId));
      await useStore((store) => {
        delete store.accounts[actorId];
        // The app registered on a server goes with the last account there, secret and all.
        forgetUnusedClient(store, actorId);
        saveStore(store);
      });
      // The row of the removed account goes with it, and a post only it had opened goes too.
      const wasCard = actorId === app.cardActor;
      refresh();
      if (!app.accounts.length) resetPreview();
      else if (wasCard) showCardFrom(firstReady());
    },
    { title: "Couldn’t remove the account", trace: "Remove account" },
  );
  if (!removed) return;
  if (!app.accounts.length) {
    app.accountsOpen = false;
    // Drafts are kept for accounts; with none left they would only be shown to whoever connects next.
    forgetDrafts();
    return;
  }
  await tick();
  byId("account-list")?.querySelector("button")?.focus();
}

// --- Open a link -------------------------------------------------------------------------------------

export function onTargetInput(value) {
  app.targetValue = value;
  app.targetInvalid = false;
  app.targetDescribedBy = null;
  // A preview belongs to the link it was read from. (With an account, what is open stays on screen.)
  app.preview = null;
  if (!app.accounts.length) app.looked = "";
  clearMessages("lookup");
  dropTargetParam();
}

function markTargetInvalid() {
  app.targetInvalid = true;
  app.targetDescribedBy = `${SLOTS.lookup.error}-text`;
}

/** The card shows what one account made of the link, and Outbox lists that account's author's posts. */
function showCardFrom(ready) {
  if (!ready) {
    resetPreview(true);
    return;
  }
  app.resolved = ready.object;
  app.cardActor = ready.actor;
}

/** The first account, in the order they were connected, that has opened the loaded link. */
function firstReady() {
  for (const account of app.accounts) {
    const lane = app.lanes[account.actor];
    if (lane?.status === "ready") return { actor: account.actor, object: lane.object };
  }
  return null;
}

// Counts the links opened, so an answer that arrives after another link was opened is dropped.
let opened = 0;

const canonicalOf = (value) => previewLink(value).then((read) => read.id);

/** One account's own reading of a link, through its server. */
export const readAs = (actor, href) =>
  withSession(actor, (own, renew) =>
    openLink(href, (address) => backendFor(own).resolve(own, address, renew), canonicalOf),
  );

/** Reads the loaded link again for one account whose server couldn't open it. */
export async function retryLane(actor) {
  const href = app.resolvedFor;
  if (!accountOf(actor) || !href || app.lanes[actor]?.status !== "failed") return;
  const generation = opened;
  const set = (lane) => {
    if (generation !== opened || app.resolvedFor !== href) return false;
    app.lanes = { ...app.lanes, [actor]: lane };
    return true;
  };
  set({ status: "loading" });
  try {
    const object = await during("Open a link again", () => readAs(actor, href));
    if (set({ status: "ready", object })) adoptHeldReply();
  } catch (failure) {
    if (failure?.sessionEnded) refresh();
    set({ status: "failed", problem: problemOf(failure, "Couldn’t open this link") });
  }
}

/**
 * Opens a link as every account that can be used, all at once: each account's server reads it itself,
 * because the ids of a post belong to the server that has it. The task ends with the first answer, which
 * the card shows; the other accounts' rows fill in as their servers answer, and one that can't open the
 * link says why in its own row. Only when every account fails is the first failure the link's.
 */
async function openAsAccounts(href, signal) {
  const accounts = app.usable;
  const generation = ++opened;
  const current = () => !signal.aborted && generation === opened && app.targetValue === href;
  const lanes = {};
  let shown = false;
  let first = null;
  let left = accounts.length;
  const show = () => {
    app.lanes = { ...lanes };
  };
  return new Promise((resolve, reject) => {
    // Cancelled while nothing has answered: the task ends (as cancelled) instead of waiting for answers that
    // are now ignored.
    signal.addEventListener("abort", () => reject(new DOMException("Cancelled.", "AbortError")), {
      once: true,
    });
    for (const account of accounts) lanes[account.actor] = { status: "loading" };
    for (const account of accounts) {
      readAs(account.actor, href).then(
        (object) => {
          if (!current()) return;
          lanes[account.actor] = { status: "ready", object };
          left -= 1;
          if (!shown) {
            shown = true;
            app.resolved = object;
            app.cardActor = account.actor;
            app.outbox = null;
            app.resolvedFor = href;
            resolve();
          }
          show();
          adoptHeldReply();
        },
        (failure) => {
          if (!current()) return;
          if (failure?.sessionEnded) refresh();
          lanes[account.actor] = {
            status: "failed",
            problem: problemOf(failure, "Couldn’t open this link"),
          };
          first ??= failure;
          left -= 1;
          if (shown) show();
          else if (left === 0) reject(first);
        },
      );
    }
  });
}

/** Shows a link no account can act on, in place of what was open; its failure is the link's. */
async function openViewOnly(href) {
  opened += 1;
  resetPreview(true);
  const object = await previewLink(href);
  if (app.targetValue === href) app.preview = object;
}

/** `keepNotice` leaves the actions' status line. */
export async function findTarget({ keepNotice = false } = {}) {
  if (app.busy) return;
  if (app.accounts.length && !app.usable.length) {
    focusFirst(document.querySelector("[data-reauth] [data-action=reconnect]"));
    return;
  }
  // What is on screen stays until the new link arrives; only the answers about it are dropped.
  if (!keepNotice) clearMessages("actions");
  clearMessages("reply");
  app.replyFor = null;
  dropReplyDrafts();
  setDrafts({ ...app.drafts, reply: blankDraft() });
  clearImageNote("reply");
  setRestored("reply", "");
  app.targetInvalid = false;
  app.targetDescribedBy = null;
  // A link, or a handle that WebFinger turns into a profile link first.
  const typed = app.targetValue.trim();
  let target = httpsUrl(typed) ?? httpsUrl(handleLink(typed));
  const handle = target ? null : parseHandle(typed);
  if (!target && !handle) {
    app.resolved = null;
    fail(
      "lookup",
      "That isn’t a link or a handle.",
      "Enter a link that starts with https://, or a handle like @you@example.com or @you.bsky.social.",
    );
    markTargetInvalid();
    byId("post-url")?.focus();
    return;
  }
  if (target) setTarget(target);
  // Signed out, and for a network with no accounts here, a link only previews.
  const signedOut = !app.accounts.length;
  app.preview = null;
  const found = await runTask(
    "lookup",
    "",
    async ({ signal }) => {
      if (handle) {
        const profile = new URL(await actorForHandle(handle));
        if (signal.aborted || app.targetValue.trim() !== typed) return;
        target = profile;
        setTarget(target);
      }
      if (signedOut) await loadPreview(target.href);
      else if (viewOnlyLink(target.href)) await openViewOnly(target.href);
      else await openAsAccounts(target.href, signal);
    },
    {
      key: "open",
      busyLabel: "Loading…",
      announce: `Loading ${(target ?? new URL(handle.origin)).hostname}…`,
      cancellable: true,
      title: "Couldn’t open this link",
      // A link that may be an ordinary web page can still be posted, as words.
      actions: (problem) =>
        problem.postLink
          ? [{ label: "Write a post with this link", run: () => writeWithLink(problem.postLink) }]
          : [],
      trace: "Open a link",
    },
  );
  app.looked = app.targetValue;
  if (found) return;
  // A link that didn't open leaves nothing on screen that belongs to the link in the field.
  app.resolved = null;
  app.cardActor = null;
  app.lanes = {};
  // Only a shown problem makes the field invalid; a cancelled lookup says "Cancelled." and leaves
  // nothing for aria-describedby to point at.
  if (app.messages.lookup.problem) markTargetInvalid();
  byId("post-url")?.focus();
}

// Paste sits inside the link field: it reads the clipboard, fills the field and opens the link at once.
export async function pasteLink() {
  const stuck = () => app.busy || (app.accounts.length && !app.usable.length);
  if (stuck()) return;
  const previous = app.targetValue;
  const copied = await readClipboard();
  if (stuck() || app.targetValue !== previous) return;
  const target =
    httpsUrl(copied ?? "")?.href ??
    httpsUrl(handleLink(copied ?? ""))?.href ??
    (parseHandle(copied ?? "") ? copied.trim() : null);
  if (!target) {
    if (copied) fail("lookup", "No link copied.", "Copy a post or profile link first.");
    else fail("lookup", "Can’t paste.", "Type the link instead.");
    app.targetDescribedBy = `${SLOTS.lookup.error}-text`;
    byId("post-url")?.focus();
    return;
  }
  app.targetValue = target;
  await findTarget();
}

// A whole link pasted into the field replaces what is there and opens at once, as the Paste button
// does. Anything else pastes as usual, so part of an address can still be edited.
export function onTargetPaste(event) {
  if (app.busy || (app.accounts.length && !app.usable.length)) return;
  const text = event.clipboardData?.getData("text").trim() ?? "";
  const target = /\s/u.test(text)
    ? null
    : (httpsUrl(text)?.href ??
      httpsUrl(handleLink(text))?.href ??
      (parseHandle(text) ? text : null));
  if (!target) return;
  event.preventDefault();
  onTargetInput(target);
  void findTarget();
}

// --- The author's posts ------------------------------------------------------------------------------

async function loadOutbox(cursor) {
  const target = app.resolved;
  const actorId = app.cardActor;
  if (!target?.outbox || !actorId) return false;
  const owner = target.outbox;
  return runTask(
    "actions",
    "",
    async () => {
      const page = await withSession(actorId, (account, renew) =>
        backendFor(account).outbox(account, target, renew, cursor),
      );
      if (app.cardActor !== actorId || app.resolved !== target) return;
      const kept = cursor && app.outbox?.owner === owner ? app.outbox.items : [];
      app.outbox = { owner, items: [...kept, ...page.items], next: page.next };
      return kept.length + page.items.length || page.next ? "" : "No posts to show.";
    },
    {
      key: "outbox",
      busyLabel: "Loading…",
      title: "Couldn’t load the posts",
      trace: "List recent posts",
    },
  );
}

/** The author's first page of posts, asked for the first time the list is opened. True when it is there. */
export async function showOutbox() {
  if (app.outbox?.owner === app.resolved?.outbox) return true;
  if (app.busy) return false;
  return loadOutbox(null);
}

export async function moreOutbox() {
  if (app.busy || !app.outbox?.next) return;
  await loadOutbox(app.outbox.next);
}

/** Opens a listed post as any link is opened, so it is checked and acted on the same way. */
export async function openListedPost(item) {
  if (app.busy) return;
  onTargetInput(item.id);
  await findTarget();
  if (app.resolved) {
    await tick();
    byId("target-card")?.scrollIntoView({ block: "start" });
  }
}

// --- Actions -----------------------------------------------------------------------------------------

// Like, repost, bookmark and follow end here. The target and account are captured up front, so a
// slow response is recorded against the link and account it was sent for, even if the page moved on.
export async function perform(actorId, action) {
  const object = targetOf(actorId);
  const handle = accountOf(actorId)?.handle;
  if (!object || app.busy) return;
  const labels = ACTIONS[action];
  await runTask(
    "actions",
    "",
    async () => {
      const result = await withSession(actorId, (account, renew) =>
        backendFor(account).act(account, action, object, renew),
      );
      app.done = { ...app.done, [activityKey(actorId, object, action)]: result };
      const worded = labelsFor(action, result);
      if (targetOf(actorId) !== object) return `${worded.noun} sent for the earlier link.`;
      const message = `${worded.sent} as @${handle}.`;
      // The button now reads as done and presses back to undo; say so only when it can't.
      return result.undo ? message : `${message} This server doesn’t allow undo from here.`;
    },
    {
      key: `act:${actorId}:${action}`,
      busyLabel: labels.doing,
      title: `Couldn’t ${labels.verb}.`,
      trace: `${action[0].toUpperCase()}${action.slice(1)} as ${handle}`,
    },
  );
  void settleFocus();
}

export async function undoLast(actorId, action) {
  const sent = sentFor(actorId, action);
  if (!sent?.undo || app.busy) return;
  const object = targetOf(actorId);
  const undone = await runTask(
    "actions",
    "",
    async () => {
      await withSession(actorId, (account, renew) =>
        backendFor(account).undo(account, sent, renew),
      );
      const { [activityKey(actorId, object, action)]: _removed, ...rest } = app.done;
      app.done = rest;
      return targetOf(actorId) === object ? `${ACTIONS[action].undone}.` : "";
    },
    {
      key: `undo:${actorId}:${action}`,
      busyLabel: "Undoing…",
      title: "Couldn’t undo.",
      trace: `Undo ${action} as ${accountOf(actorId)?.handle}`,
    },
  );
  if (!undone) void focusProblem("actions");
  void settleFocus();
}

// --- Tabs ----------------------------------------------------------------------------------------------

/** Shows a tab and remembers it for the next visit. Both panels stay in the page. */
export function selectTab(name) {
  if (!TABS.includes(name)) return;
  app.tab = name;
  try {
    localStorage.setItem(TAB_KEY, name);
  } catch {
    // The tab then lasts until the page closes.
  }
}

// --- The composers -------------------------------------------------------------------------------------
// "reply" answers the loaded post and opens under its actions; "post" is a new post, always open in its tab.

// Any change to a draft ends the idempotency key of an earlier send, unless the change is the key itself.
function patchDraft(mode, patch) {
  setDrafts({ ...app.drafts, [mode]: { ...app.drafts[mode], key: null, ...patch } });
}

// The drafts' words are kept in this browser as they are typed, so a reload, a discarded tab or another app
// in front for a while loses nothing. Images can't be kept; their number is, so the page can say so.
let persistTimer = 0;
// Not before the saved drafts have been read at start-up, or an empty draft would overwrite them.
let draftsReady = false;

// Whether this page changed its drafts since it last saved them. A page that changed nothing (a second tab, a
// reload) never writes, so it can't overwrite or delete what another tab saved.
let draftsDirty = false;

function setDrafts(next) {
  app.drafts = next;
  draftsDirty = true;
  if (draftsReady) {
    clearTimeout(persistTimer);
    persistTimer = setTimeout(flushDrafts, 400);
  }
}

// A saved reply draft waiting for its post to open. It stays in storage until that post opens, or another does.
let heldReply = null;

/**
 * Saves the drafts now (before leaving the page); saves nothing for an empty draft. A draft keeps its
 * idempotency key, so a resend after a reload can't post twice, and its language and chosen visibility. A
 * post with words or images also keeps the visibility it showed, so that another tab sending a post can't
 * change who sees this one.
 */
export function flushDrafts() {
  clearTimeout(persistTimer);
  if (!draftsReady || !draftsDirty) return;
  draftsDirty = false;
  const { reply, post } = app.drafts;
  const saved = {};
  if (hasContent(reply) || reply.language || reply.visibility) {
    saved.reply = {
      target: app.resolvedFor,
      actor: app.replyFor ?? heldReply?.actor ?? null,
      text: reply.text,
      images: reply.images.length,
      key: reply.key,
      language: reply.language,
      visibility: reply.visibility,
    };
  } else if (heldReply) {
    saved.reply = heldReply;
  }
  if (hasContent(post) || post.language || post.visibility) {
    saved.post = {
      text: post.text,
      images: post.images.length,
      key: post.key,
      language: post.language,
      visibility: post.visibility ?? (hasContent(post) ? (app.lastVisibility ?? "public") : null),
      off: Object.keys(post.off),
      texts: post.texts,
      swaps: post.swaps,
    };
  }
  try {
    if (Object.keys(saved).length) localStorage.setItem(DRAFTS_KEY, JSON.stringify(saved));
    else localStorage.removeItem(DRAFTS_KEY);
  } catch {
    // The drafts then last until the page closes.
  }
}

const hasContent = (draft) =>
  Boolean(draft.text.trim()) ||
  draft.images.length > 0 ||
  Object.values(draft.texts ?? {}).some((text) => text.trim());

/** The words an account has of its own, as saved: an object of strings, or nothing. */
function ownTexts(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const kept = Object.entries(value).filter(
    ([actor, text]) => typeof text === "string" && actor.length <= 500,
  );
  return kept.length ? Object.fromEntries(kept.slice(0, 50)) : null;
}

/** The handles an account names differently, as saved: { actor: { handle: replacement } }, or nothing. */
function savedSwaps(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const kept = {};
  for (const [actor, pairs] of Object.entries(value).slice(0, 50)) {
    if (!pairs || typeof pairs !== "object" || Array.isArray(pairs)) continue;
    const own = Object.entries(pairs)
      .filter(([from, to]) => typeof to === "string" && from.length <= 300 && to.length <= 300)
      .slice(0, 50);
    if (own.length) kept[actor] = Object.fromEntries(own);
  }
  return kept;
}

/** The drafts saved by an earlier visit, checked for shape; nothing for a missing or damaged record. */
function readSavedDrafts() {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFTS_KEY)) ?? {};
    const keep = (draft) =>
      typeof draft?.text === "string" &&
      (draft.text.trim() ||
        draft.images > 0 ||
        draft.language ||
        draft.visibility ||
        ownTexts(draft.texts))
        ? {
            target: String(draft.target ?? ""),
            actor: typeof draft.actor === "string" ? draft.actor : null,
            off: Array.isArray(draft.off) ? draft.off.filter((id) => typeof id === "string") : [],
            texts: ownTexts(draft.texts) ?? {},
            swaps: savedSwaps(draft.swaps),
            text: draft.text,
            images: Number(draft.images) || 0,
            key: typeof draft.key === "string" && draft.key.length <= 200 ? draft.key : null,
            language: knownLanguage(draft.language) ? draft.language : "",
            visibility: REACH_VALUES.includes(draft.visibility) ? draft.visibility : null,
          }
        : null;
    return { reply: keep(saved.reply), post: keep(saved.post) };
  } catch {
    return { reply: null, post: null };
  }
}

/** What an account's API can send for who sees a new post. */
const allowedVisibilities = (account) => backendFor(account)?.visibilities?.(account) ?? ["public"];

const visibilityLabel = (value) => VISIBILITIES.find((choice) => choice.value === value)?.label;

// The composers. "reply" answers the post or profile in the row of the account whose Reply was pressed
// (`app.replyFor`); "post" is a new post for every account that isn't switched off.
const replyAccount = () => accountOf(app.replyFor);
const replyTarget = () => targetOf(app.replyFor);

export const profileComposer = (mode) => mode === "reply" && replyTarget()?.isActor === true;
const isReply = (mode) => mode === "reply" && !profileComposer(mode);

/** What was asked for: the choice made for the draft, else for a new post that of the last one sent. */
const wantedVisibility = (mode) =>
  app.drafts[mode].visibility ?? (isReply(mode) ? null : app.lastVisibility);

/** Who can see a new post from this account; null when it can send nothing as narrow as what was asked for. */
const postVisibility = (account, mode = "post") =>
  usableVisibility(wantedVisibility(mode), allowedVisibilities(account), "public");

/**
 * Where a reply starts: never wider than the post it answers, and never wider than the account's own
 * setting (as Mastodon's composer does), so someone who keeps their posts to followers doesn't publish a
 * reply to a public post without choosing to.
 */
function replyStart(account) {
  const allowed = allowedVisibilities(account);
  const own = allowed.includes(account?.visibility) ? account.visibility : undefined;
  return stricterVisibility(replyTarget()?.visibility, own);
}

const replyValues = (account) =>
  replyChoices(replyTarget()?.visibility, replyStart(account), allowedVisibilities(account));

/** Who can see the reply: the choice made for it, else where it starts; null as for a new post. */
function replyVisibility(account) {
  return usableVisibility(wantedVisibility("reply"), replyValues(account), replyStart(account));
}

/** What a send from this account would use for who sees it (null: nothing allowed is narrow enough). */
const visibilityFor = (mode, account) =>
  isReply(mode) ? replyVisibility(account) : postVisibility(account, mode);

/**
 * What the Post tab says about one account: whether this post goes there and, when it can't, why. An
 * account is left out when it was switched off, needs connecting again, or can't send who sees the post
 * as chosen (Bluesky has only public posts): the rest still get it.
 */
export function postRow(account) {
  const draft = app.drafts.post;
  const off = draft.off[account.actor] === true;
  const visibility = postVisibility(account);
  const wanted = wantedVisibility("post");
  let reason = "";
  if (account.needsReauth) reason = "Connect it again to post.";
  else if (!visibility) {
    reason = `Can’t send “${visibilityLabel(wanted)}”: ${allowedLabel(account)}.`;
  }
  return {
    on: !off && !reason,
    off,
    reason,
    visibility,
    text: postText(account),
    own: draft.texts[account.actor] !== undefined,
  };
}

const allowedLabel = (account) => {
  const allowed = allowedVisibilities(account);
  return `this account’s posts are ${allowed.map((value) => visibilityLabel(value).toLowerCase()).join(" or ")} only`;
};

/** The accounts the Post tab's post goes to. */
const postAccounts = () => app.accounts.filter((account) => postRow(account).on);

/** The accounts a composer writes for: the one being replied from, or those a new post goes to. */
const composerAccounts = (mode) =>
  mode === "reply" ? [replyAccount()].filter(Boolean) : postAccounts();

/** A verified target is available only in the contextual React composer. */
export const mentionHandle = (mode) =>
  mode === "reply" && replyTarget()?.author ? replyTarget().mention : "";

export function mentionNote(mode) {
  const handle = mentionHandle(mode);
  if (!handle || !isReply(mode) || replyAccount()?.type !== "mastodon") return "";
  const visibility = visibilityOf(mode);
  if (visibility === "private" || visibility === "direct") {
    return "If missing, the author’s mention is added on send so they can receive this reply.";
  }
  return "A reply can appear in the thread without notifying the author.";
}

/** The choices of who can see a draft: what the API sends, and for a reply nothing wider than its post. */
export function visibilityChoices(mode) {
  if (isReply(mode)) {
    const values = replyValues(replyAccount());
    return VISIBILITIES.filter((choice) => values.includes(choice.value));
  }
  // A new post offers what any account it goes to can send: the others say they can't (`postRow`).
  const accounts = mode === "reply" ? [replyAccount()] : app.usable;
  const values = accounts.flatMap((account) => allowedVisibilities(account));
  return VISIBILITIES.filter((choice) => values.includes(choice.value));
}

/** The visibility the select shows: a reply's own; a new post's as chosen, else the widest offered. */
export function visibilityOf(mode) {
  if (mode === "reply") return visibilityFor(mode, replyAccount());
  const choices = visibilityChoices(mode).map((choice) => choice.value);
  return usableVisibility(wantedVisibility(mode), choices, "public");
}

/** Why a reply shows something other than what was asked for, or "" when it shows just that. */
export function visibilityNote(mode) {
  if (mode !== "reply") return "";
  const wanted = wantedVisibility(mode);
  const shown = visibilityOf(mode);
  if (!wanted || wanted === shown) return "";
  const missing = `“${visibilityLabel(wanted)}” can’t be used here.`;
  return shown
    ? `${missing} Changed to “${visibilityLabel(shown)}”.`
    : `${missing} Choose who can see this.`;
}

export function setVisibility(mode, value) {
  patchDraft(mode, { visibility: value });
}

// Images belong to the draft, not to an account, so what may be attached is what every account that takes
// images takes: the fewest, the smallest and the kinds they all know.
const imageAccounts = (mode) => composerAccounts(mode).filter((account) => can(account, "images"));

/** True when an account this draft goes to takes images (the others get the words only). */
export const canAttachImages = (mode) => imageAccounts(mode).length > 0;

/** What those accounts' servers limit in an image, as one set of limits. */
function imageLimits(mode) {
  const limits = imageAccounts(mode).map((account) => account.limits ?? {});
  const sizes = limits.map((each) => each.imageBytes).filter(Boolean);
  const kinds = limits.map((each) => each.mimeTypes).filter(Boolean);
  return {
    imageBytes: sizes.length ? Math.min(...sizes) : undefined,
    mimeTypes: kinds.length
      ? kinds.reduce((all, each) => all.filter((kind) => each.includes(kind)))
      : undefined,
  };
}

/** The most images a post holds on the accounts it goes to. */
export const maxImages = (mode) =>
  Math.min(
    MAX_IMAGES,
    ...imageAccounts(mode).map((account) => account.limits?.images ?? MAX_IMAGES),
  );

function countText(account, text, reply = null, visibility = undefined) {
  const backend = backendFor(account);
  const outgoing = backend?.composeText?.(text, reply, visibility) ?? text;
  // A backend that counts its own way says so; the rest count as Mastodon does.
  return backend?.count
    ? backend.count(outgoing)
    : countCharacters(outgoing, account.limits?.urlLength);
}

/** How long one account's outgoing text is: `used` characters of its server's `max`. */
function lengthFor(mode, account) {
  const words = mode === "post" ? postText(account) : app.drafts[mode].text;
  const max = account.limits?.characters ?? null;
  if (!max) return { used: countGraphemes(words.trim()), max };
  const reply = isReply(mode) ? replyTarget() : null;
  return { used: countText(account, words, reply, visibilityFor(mode, account)), max };
}

/**
 * How long the outgoing text is. For one account, its own count; without one, the account with the least
 * room left (the one the bar shows, since a new post goes to several).
 */
export function characters(mode, account) {
  if (account) return lengthFor(mode, account);
  // The shared words are counted against the accounts that use them: one with words of its own has its own count.
  const sharing = composerAccounts(mode).filter(
    (each) => mode !== "post" || app.drafts.post.texts[each.actor] === undefined,
  );
  const counts = (sharing.length ? sharing : composerAccounts(mode)).map((each) =>
    lengthFor(mode, each),
  );
  if (!counts.length) return { used: countGraphemes(app.drafts[mode].text.trim()), max: null };
  const room = (count) => (count.max ? count.max - count.used : Number.POSITIVE_INFINITY);
  return counts.reduce((least, each) => (room(each) < room(least) ? each : least));
}

/** Whether this account's outgoing words are past what its server takes. */
export function accountOver(account) {
  const { used, max } = lengthFor("post", account);
  return max ? used > max : false;
}

/**
 * What is wrong with the post for one account it goes to, as sentences: words past its limit, and handles of
 * another network nobody has said who they are here. Nothing for an account the post doesn't go to.
 */
export function accountIssues(account) {
  if (!postRow(account).on) return [];
  const issues = [];
  const { used, max } = lengthFor("post", account);
  if (max && used > max) issues.push(`${used - max} over the limit of ${max}.`);
  for (const handle of unknownHandles(account)) {
    issues.push(`${handle} isn’t a handle on this network yet.`);
  }
  return issues;
}

/**
 * The handles of another network in what would be sent for this account. A shared post's are those with no
 * replacement yet. An account's own words are read as written, so a handle typed only there is flagged too,
 * and only "Keep as text" dismisses it.
 */
function unknownHandles(account) {
  const { texts, swaps } = app.drafts.post;
  const own = texts[account.actor];
  if (own === undefined) {
    return mentionRows(account).flatMap((row) => (row.replacement ? [] : [row.handle]));
  }
  const mentions = backendFor(account)?.mentions;
  if (!mentions) return [];
  const chosen = swaps[account.actor] ?? {};
  return handlesIn(own).filter((handle) => !mentions.fits(handle) && chosen[handle] !== handle);
}

/** Whether a draft is past what an account's server takes, so sending it would only be refused. */
export function overLimit(mode) {
  return composerAccounts(mode).some((account) => {
    const { used, max } = characters(mode, account);
    return max ? used > max : false;
  });
}

// A reply is written for one account and never copied to another, so each account's row keeps its own
// draft. `drafts.reply` is the one of `replyOwner`; the drafts of the other accounts wait here.
let replyOwner = null;
const stashedReplies = new Map();

/** Makes `drafts.reply` the draft of this account's reply: the one it had, else an empty one. */
function takeReplyDraft(actor) {
  if (replyOwner === actor) return;
  if (replyOwner && hasContent(app.drafts.reply)) stashedReplies.set(replyOwner, app.drafts.reply);
  setDrafts({ ...app.drafts, reply: stashedReplies.get(actor) ?? blankDraft() });
  stashedReplies.delete(actor);
  replyOwner = actor;
  clearImageNote("reply");
  setRestored("reply", "");
}

/** Forgets every reply draft: the link they answered is gone. */
function dropReplyDrafts() {
  stashedReplies.clear();
  replyOwner = null;
}

export async function openReply(actor) {
  const account = accountOf(actor);
  if (app.busy || !account || !targetOf(actor)) return;
  clearMessages("reply");
  takeReplyDraft(actor);
  app.replyFor = actor;
  await tick();
  const field = byId("reply-text");
  field?.focus();
  field?.setSelectionRange(field.value.length, field.value.length);
}

/** Closes the reply form, keeping its draft, and gives focus back to the Reply it was opened from. */
export async function closeReply() {
  if (app.busy) return;
  const actor = app.replyFor;
  app.replyFor = null;
  await tick();
  focusFirst(laneControl(actor, "reply") ?? laneControl(actor, "mention"));
}

/** Opens the Post tab with `link` added to the text, from a link that isn't a Fediverse post. */
async function writeWithLink(link) {
  patchDraft("post", { text: withLink(app.drafts.post.text, link) });
  selectTab("post");
  await tick();
  const field = byId("post-text");
  field?.focus();
  field?.setSelectionRange(field.value.length, field.value.length);
}

/** Switches an account on or off for the new post. */
export function setPostAccount(actor, on) {
  const off = { ...app.drafts.post.off };
  if (on) delete off[actor];
  else off[actor] = true;
  patchDraft("post", { off });
}

/** The words the new post has for one account: its own if it writes separately, else the shared ones with its handles. */
export function postText(account) {
  const { text, texts, swaps } = app.drafts.post;
  return texts[account.actor] ?? applySwaps(text, swaps[account.actor]);
}

/**
 * Types into one account's box. The shared words follow along in every account that isn't written separately
 * (the handles this account names differently are put back first); a separate account changes only itself.
 */
export function setAccountText(actor, value) {
  const { texts, swaps } = app.drafts.post;
  if (texts[actor] !== undefined) patchDraft("post", { texts: { ...texts, [actor]: value } });
  else patchDraft("post", { text: undoSwaps(value, swaps[actor]) });
  forgetSent("post", value);
  forgetRestoredIfEmpty("post");
}

/** Whether an account's own words differ from the shared ones, so joining the sync again would lose them. */
export function hasOwnChanges(account) {
  const { text, texts, swaps } = app.drafts.post;
  const own = texts[account.actor];
  return own !== undefined && own !== applySwaps(text, swaps[account.actor]);
}

/** Pulls the shared words into an account that has its own, keeping the handles chosen for it. */
export function syncText(actor) {
  const { text, texts, swaps } = app.drafts.post;
  if (texts[actor] === undefined) return;
  patchDraft("post", { texts: { ...texts, [actor]: applySwaps(text, swaps[actor]) } });
}

/** Has an account write separately from now on (starting from its words as they are), or share the words again. */
export function separateText(actor, on) {
  const { texts } = app.drafts.post;
  const account = accountOf(actor);
  if (on && account) patchDraft("post", { texts: { ...texts, [actor]: postText(account) } });
  else
    patchDraft("post", {
      texts: Object.fromEntries(Object.entries(texts).filter(([id]) => id !== actor)),
    });
}

/** The handles in the shared words that aren't this account's network's, with what it writes for each instead. */
export function mentionRows(account) {
  const { text, swaps } = app.drafts.post;
  const mentions = backendFor(account)?.mentions;
  if (!mentions) return [];
  return handlesIn(text)
    .filter((handle) => !mentions.fits(handle))
    .map((handle) => ({
      handle,
      replacement: swaps[account.actor]?.[handle] ?? "",
      example: mentions.example,
    }));
}

/** Opens the search for who `handle` (of another network) is on this account's network. */
export function openFinder(actor, handle) {
  const query = handle.slice(1).split(/[@.]/)[0];
  app.finder = { actor, handle, query, status: "idle", people: [], message: "" };
  app.finderOpen = true;
  void findPeople(query);
}

export function closeFinder() {
  app.finderOpen = false;
}

/** The dialog closed, by any way: nothing is searched for any more. */
export function finderClosed() {
  finding += 1;
  app.finder = null;
  app.finderOpen = false;
}

let finding = 0;

/** Looks for people on the account's network; what it finds (or why not) is in `app.finder`. */
export async function findPeople(query) {
  const current = app.finder;
  const backend = backendFor(accountOf(current?.actor));
  if (!current || !backend?.people || !query.trim()) return;
  finding += 1;
  const mine = finding;
  app.finder = { ...current, query, status: "searching", people: [], message: "" };
  const settle = (patch) => {
    if (mine === finding && app.finder) app.finder = { ...app.finder, ...patch };
  };
  try {
    const people = await during("Find people", () =>
      withSession(current.actor, (own, renew) => backend.people(own, query.trim(), renew)),
    );
    settle({ status: "done", people });
  } catch (error) {
    settle({
      status: "failed",
      message: error instanceof Problem ? error.message : "The search didn’t work. Try again.",
    });
  }
}

/** Whether an account's network can be searched as a handle is typed. */
export const suggestsPeople = (account) => backendFor(account)?.typeahead === true;

/** People on an account's network matching `query`, for the suggestions under a handle's field. */
export const suggestPeople = (actor, query, signal) =>
  during("Suggest people", () =>
    withSession(actor, (own, renew) =>
      backendFor(own).people(own, query, renew, signal, { typing: true }),
    ),
  );

/**
 * People to mention for what is typed in a writing box: searched on each network the words go to (the one
 * account's for its own box or a reply), taking turns so none crowds out the others. A network that can't
 * be searched, or fails, adds nothing.
 */
export async function suggestMentions(mode, actor, query, signal) {
  const own = accountOf(actor) ?? (mode === "reply" ? replyAccount() : null);
  const accounts = own ? [own] : app.accounts.filter((account) => postRow(account).on);
  const searched = new Map();
  for (const account of accounts) {
    const { network, mentions, typeahead } = backendFor(account) ?? {};
    // A handle that goes on with a server is only worth asking where such handles are written.
    const fits = !query.includes("@") || mentions?.fits(`@${query}`);
    if (typeahead && fits && !searched.has(network)) searched.set(network, account.actor);
  }
  const found = await Promise.all(
    [...searched.values()].map((each) => suggestPeople(each, query, signal).catch(() => [])),
  );
  const turns = Array.from({ length: 5 }, (_, turn) => found.map((people) => people[turn])).flat();
  return [
    ...new Map(turns.filter(Boolean).map((person) => [person.handle, person])).values(),
  ].slice(0, 5);
}

/** Uses a person found for the handle being replaced, and closes the dialog. */
export async function choosePerson(handle) {
  const current = app.finder;
  if (!current) return;
  setSwap(current.actor, current.handle, handle);
  const input = `swap-${current.actor}-${current.handle}`;
  closeFinder();
  await tick();
  document.getElementById(input)?.focus();
}

/** Writes `replacement` for a handle in one account's words; empty keeps the handle as it was. */
export function setSwap(actor, handle, replacement) {
  const { swaps } = app.drafts.post;
  const own = { ...swaps[actor] };
  if (replacement.trim()) own[handle] = replacement.trim();
  else delete own[handle];
  patchDraft("post", { swaps: { ...swaps, [actor]: own } });
}

/** Throws a draft away, with whatever was said about it, and puts the cursor back in the empty box. */
export async function discardDraft(mode) {
  if (app.busy) return;
  setDrafts({ ...app.drafts, [mode]: blankDraft() });
  clearMessages(mode);
  clearImageNote(mode);
  setRestored(mode, "");
  await tick();
  byId(`${mode}-text`)?.focus();
}

export function onComposeInput(mode, text) {
  patchDraft(mode, { text });
  forgetSent(mode, text);
  forgetRestoredIfEmpty(mode);
}

// "Posted as …" is about the last post: once the next one is being written it goes.
function forgetSent(mode, text) {
  if (mode === "post" && text && !app.busy) setMessage("post", { status: "" });
}

function setRestored(mode, text) {
  app.restored = { ...app.restored, [mode]: text };
}

// A restored draft that has been emptied by hand has nothing left to discard.
function forgetRestoredIfEmpty(mode) {
  if (!hasContent(app.drafts[mode])) setRestored(mode, "");
}

export function setLanguage(mode, language) {
  patchDraft(mode, { language });
}

/**
 * Says something about a draft's images, beside the button that adds them and apart from the section's
 * messages, so a failed send's warning stays. The line is cleared first, so the same words are said again.
 * What went well is only for screen readers (`unseen`); the images themselves show it.
 */
async function noteImages(mode, text, unseen = false) {
  clearImageNote(mode);
  await tick();
  app.imageNotes = { ...app.imageNotes, [mode]: { text, unseen } };
  await tick();
  if (text && !unseen) byId(`${mode}-image-note`)?.scrollIntoView({ block: "nearest" });
}

function clearImageNote(mode) {
  app.imageNotes = { ...app.imageNotes, [mode]: NO_NOTE };
}

export const imageCountOf = (count) => `${count} ${count === 1 ? "image" : "images"}`;

let imageCount = 0;

/**
 * Adds the picked files as images, up to what the server's post holds, and says what was left out: what
 * isn't an image, what is of a kind the server doesn't take (when it has said), and what wouldn't fit. One
 * that is too large is added, and says so itself.
 */
export function addImages(mode, files) {
  if (app.busy) return;
  const picked = [...files];
  const images = picked.filter(isImage);
  const notes = [];
  const usable = images.filter((file) => {
    const problem = kindProblem(file, imageLimits(mode));
    if (problem) notes.push(problem);
    return !problem;
  });
  const room = maxImages(mode) - app.drafts[mode].images.length;
  const added = usable.slice(0, room).map((file) => {
    imageCount += 1;
    return { key: imageCount, file, alt: "" };
  });
  if (added.length) patchDraft(mode, { images: [...app.drafts[mode].images, ...added] });
  if (usable.length > room) notes.push(`A post holds ${imageCountOf(maxImages(mode))} at most.`);
  if (images.length < picked.length) notes.push("Only images can be added.");
  if (notes.length) void noteImages(mode, notes.join(" "));
  else if (added.length) void noteImages(mode, `${imageCountOf(added.length)} added.`, true);
}

export async function removeImage(mode, key) {
  patchDraft(mode, { images: app.drafts[mode].images.filter((image) => image.key !== key) });
  clearImageNote(mode);
  forgetRestoredIfEmpty(mode);
  await tick();
  byId(`${mode}-add-image`)?.focus();
}

export const describeImage = (mode, key, alt) => patchImage(mode, key, { alt });

/** What stands between an image and the server's size limit: null, or what to say and offer. */
export function oversize(mode, image) {
  const limits = imageLimits(mode);
  if (!tooLarge(image.file, limits)) return null;
  return {
    size: megabytes(image.file.size),
    max: megabytes(limits.imageBytes),
    resizable: canResize(image.file) && !image.failed,
    failed: Boolean(image.failed),
  };
}

const patchImage = (mode, key, patch) => {
  patchDraft(mode, {
    images: app.drafts[mode].images.map((image) =>
      image.key === key ? { ...image, ...patch } : image,
    ),
  });
};

/** Replaces an image that is over the server's limit with a smaller copy of it. */
export async function shrinkImage(mode, key) {
  const image = app.drafts[mode].images.find((each) => each.key === key);
  const max = imageLimits(mode).imageBytes;
  if (app.busy || !image || image.resizing || !max) return;
  patchImage(mode, key, { resizing: true });
  let patch;
  try {
    const file = await resizeImage(image.file, max);
    patch = { file, resizedFrom: image.file.size };
  } catch {
    patch = { failed: true };
  }
  // The image may have been removed, or the draft replaced, meanwhile.
  if (!app.drafts[mode].images.some((each) => each.key === key)) return;
  patchImage(mode, key, { ...patch, resizing: false });
  await tick();
  byId(`${mode}-image-${key}-notice`)?.focus();
}

/** Whether a draft can be sent: someone to send it from, words or an image for each, nothing over a limit. */
export function draftReady(mode) {
  const accounts = composerAccounts(mode);
  if (!accounts.length || overLimit(mode)) return false;
  if (accounts.some((account) => !visibilityFor(mode, account))) return false;
  const draft = app.drafts[mode];
  const pictured = canAttachImages(mode) && draft.images.length > 0;
  if (pictured && draft.images.some((image) => oversize(mode, image))) return false;
  return accounts.every((account) => {
    const words = mode === "post" ? postText(account) : draft.text;
    return Boolean(words.trim()) || (pictured && can(account, "images"));
  });
}

/** Sends a draft as a reply or a new post. The draft goes, and a reply's form closes, only once sent. */
export async function sendCompose(mode) {
  if (app.busy || !draftReady(mode)) return;
  const draft = app.drafts[mode];
  const reply = isReply(mode) ? replyTarget() : null;
  const profile = profileComposer(mode) ? replyTarget() : null;
  const accounts = composerAccounts(mode);
  // The same draft sent again after an unclear answer carries the same key, so it can't post twice.
  const idempotencyKey = draft.key ?? randomString();
  patchDraft(mode, { key: idempotencyKey });
  const labels = ACTIONS[reply ? "reply" : "post"];
  const sentBy = [];
  let failure = null;
  let message = "";
  const sent = await runTask(
    mode,
    "",
    async () => {
      // Account by account: one that fails doesn't stop the others, and a retry sends only to those left.
      for (const account of accounts) {
        const words = mode === "post" ? postText(account) : draft.text;
        const visibility = visibilityFor(mode, account);
        try {
          await withSession(account.actor, (own, renew) =>
            backendFor(own).compose(
              own,
              {
                text: words,
                language: draft.language,
                images: can(account, "images") ? draft.images : [],
                reply,
                profile,
                idempotencyKey,
                visibility,
              },
              renew,
            ),
          );
          sentBy.push({ account, visibility });
        } catch (error) {
          if (accounts.length === 1) throw error;
          failure ??= { account, error };
        }
      }
      const list = sentBy
        .map(
          ({ account, visibility }) =>
            `@${account.handle} (${visibilityLabel(visibility)?.toLowerCase()})`,
        )
        .join(", ");
      message = list ? `${labels.sent} as ${list}.` : "";
      if (failure) {
        const { account, error } = failure;
        // What went through is said with what didn't, so a retry isn't a second post for anyone.
        if (error instanceof Problem) {
          error.message = `${message ? `${message} ` : ""}As @${account.handle}: ${error.message}`;
          // The card stays when something was sent, even for an ended session: only it says what went.
          if (message) error.sessionEnded = false;
        }
        throw error;
      }
      // A reply's form closes and the message goes to the actions; a post's stays in its own tab.
      return mode === "post" ? message : "";
    },
    {
      key: `${mode}-send`,
      busyLabel: labels.doing,
      title: `Couldn’t ${labels.verb}.`,
      trace: mode === "post" ? "Publish a post" : "Reply",
    },
  );
  if (sent) {
    if (!reply) rememberVisibility(visibilityOf(mode));
    const actor = app.replyFor;
    setDrafts({ ...app.drafts, [mode]: blankDraft() });
    clearImageNote(mode);
    setRestored(mode, "");
    if (mode === "reply") {
      app.replyFor = null;
      setMessage("actions", { status: message });
      // Back to Reply, as Cancel does: the first action is Like, where a second Enter would like the post.
      await tick();
      if (document.activeElement === document.body)
        focusFirst(laneControl(actor, "reply") ?? laneControl(actor, "mention"));
    }
  } else {
    // The accounts it did reach are switched off, so sending again goes only where it hasn't been.
    if (mode === "post" && sentBy.length) {
      patchDraft("post", {
        // Still the same words, so the same key: a server that took them and timed out won't post them twice.
        key: idempotencyKey,
        off: {
          ...app.drafts.post.off,
          ...Object.fromEntries(sentBy.map(({ account }) => [account.actor, true])),
        },
      });
    }
    if (mode === "post" || app.replyOpen) void focusProblem(mode);
  }
  void settleFocus();
}

function rememberVisibility(visibility) {
  app.lastVisibility = visibility;
  try {
    localStorage.setItem(VISIBILITY_KEY, visibility);
  } catch {
    // The choice then lasts until the page closes.
  }
}

const missingImages = (count) =>
  count
    ? ` ${count === 1 ? "Its image wasn’t" : `Its ${count} images weren’t`} kept: add ${count === 1 ? "it" : "them"} again.`
    : "";

/**
 * Puts a saved post draft back at once, before anything is looked up, with its language and its chosen
 * visibility, and says so when there is something written (and when images weren't kept). A saved reply
 * draft is only held: it belongs to a post that has to open first.
 */
function restoreSavedDrafts(saved) {
  if (saved.post) {
    const { text, language, visibility, key, off, texts, swaps } = saved.post;
    patchDraft("post", {
      text,
      language,
      visibility,
      key,
      off: Object.fromEntries(off.map((actor) => [actor, true])),
      texts,
      swaps,
    });
    if (text.trim() || saved.post.images || Object.keys(texts).length) {
      setRestored("post", `Post draft restored.${missingImages(saved.post.images)}`);
    }
  }
  heldReply = saved.reply;
}

/**
 * Gives the held reply draft back, in an open reply form, when its post opens; opening another post drops it, as it was written
 * for a different one. A post that didn't open (a slow or failing server, a reconnect) leaves it held, in
 * storage, for the next visit.
 */
function adoptHeldReply() {
  if (!heldReply || !app.resolved) return;
  if (heldReply.target !== app.resolvedFor) {
    heldReply = null;
    return;
  }
  // It opens under the account it was written for, once that account has read the link; the others may
  // still be loading, so it waits for it.
  const actor = heldReply.actor ?? app.cardActor;
  const lane = app.lanes[actor];
  // A link it couldn't open for that account leaves it held, in storage, for the next visit.
  if (lane?.status !== "ready") return;
  const { text, language, visibility, key } = heldReply;
  replyOwner = actor;
  patchDraft("reply", { text, language, visibility, key });
  if (text.trim() || heldReply.images) {
    // The form opens, so the draft and what is said about it are in view.
    app.replyFor = actor;
    const kind = lane.object.isActor ? "Post" : "Reply";
    setRestored("reply", `${kind} draft restored.${missingImages(heldReply.images)}`);
  }
  heldReply = null;
}

/** Forgets every draft, in the page and in this browser: the last account was removed, or all data reset. */
function forgetDrafts() {
  heldReply = null;
  clearTimeout(persistTimer);
  setDrafts({ reply: blankDraft(), post: blankDraft() });
  clearImageNote("reply");
  clearImageNote("post");
  app.restored = { reply: "", post: "" };
  app.lastVisibility = null;
  try {
    localStorage.removeItem(VISIBILITY_KEY);
    localStorage.removeItem(DRAFTS_KEY);
  } catch {
    // Nothing was saved.
  }
}

export async function resetData() {
  await forgetAccounts(app.accounts);
  forgetDrafts();
  resetStore();
  location.reload();
}

// --- Start-up ----------------------------------------------------------------------------------------

function onStorage(event) {
  if (event.key !== STORE_KEY && event.key !== null) return;
  try {
    refresh();
    // No account left (removed in another tab): what was open has nothing to show.
    if (!app.accounts.length) {
      resetPreview();
      app.accountsOpen = false;
    } else if (!firstReady()) resetPreview(true);
  } catch (error) {
    resetPreview();
    app.unsupported = checkSupport();
    if (!app.unsupported) {
      showProblem(app.accounts.length ? "actions" : "auth", error, "Couldn’t read your accounts");
    }
  }
}

/**
 * Shows a shared link's post before sign-in, read from its own server. Best effort: a server that
 * blocks this page, or a link that isn't Fediverse data, leaves the plain "Shared link" card.
 */
async function loadPreview(value) {
  app.previewFor = value;
  const target = httpsUrl(value);
  if (!target) return;
  const current = () => !app.accounts.length && app.targetValue === value;
  try {
    const object = await during("Preview a link", () => previewLink(target.href));
    if (current()) app.preview = object;
  } catch {
    if (current()) app.preview = null;
  }
  if (current()) app.looked = value;
}

async function run() {
  app.unsupported = checkSupport();
  if (app.unsupported) return;
  const savedDrafts = readSavedDrafts();
  refresh();
  // A saved post draft needs no lookup, so it is back before the first paint; a saved reply waits for its post.
  restoreSavedDrafts(savedDrafts);
  window.addEventListener("storage", onStorage);
  // Leaving the page must not lose the last words typed.
  window.addEventListener("pagehide", flushDrafts);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushDrafts();
  });

  const callback = new URL(location.href);
  // The Shortcut sends `url`; the Android share target may send the link inside `text`.
  const shared =
    sharedLink(callback.searchParams) ??
    httpsUrl(handleLink(callback.searchParams.get("url") ?? callback.searchParams.get("text")));
  // Read before `setTarget` below rewrites the address to the plain HTTPS link.
  const wantsReply = protocolLink(callback.searchParams.get("url"))?.scheme === "web+reply";
  const pasteShortcut = callback.searchParams.get("via") === "shortcut-paste";
  const wantsPost = callback.searchParams.get("tab") === "post";
  const oauthParams = ["code", "state", "error", "error_description", "error_uri", "iss"];
  const params = ["code", "state", "error"].some((key) => callback.searchParams.has(key))
    ? new URLSearchParams(callback.search)
    : null;
  if (params) for (const key of oauthParams) callback.searchParams.delete(key);
  callback.searchParams.delete("via");
  callback.searchParams.delete("tab");
  for (const key of ["text", "title"]) callback.searchParams.delete(key);
  if (params || callback.href !== location.href)
    history.replaceState(history.state, "", callback.href);
  // A link opens React; the home-screen shortcut opens Post; otherwise the tab last used.
  app.tab = shared || pasteShortcut ? "react" : wantsPost ? "post" : savedTab();
  if (shared) setTarget(shared, Boolean(history.state?.local));
  if (params) {
    // With an account already connected the sign-in form lives in the accounts sheet, so a failed
    // return opens it there with the error beside the form.
    if (app.accounts.length) void openAccountsSheet(true);
    const signedIn = await runTask(
      "auth",
      "",
      async () => {
        await completeSignIn(params, ({ target, account }) => {
          if (target) setTarget(target);
          // A failed return shows what was typed again, so the marked field isn't empty.
          app.accountValue = account;
        });
        refresh();
        app.accountValue = "";
        app.profileLinkMode = false;
      },
      {
        key: "continue",
        busyLabel: "Connecting…",
        title: "Connection failed",
        trace: "Finish signing in",
      },
    );
    if (!signedIn) {
      app.accountInvalid = true;
      return;
    }
    app.accountsOpen = false;
  }
  if (app.targetValue && app.usable.length) await findTarget();
  else if (app.targetValue && !app.accounts.length) void loadPreview(app.targetValue);
  adoptHeldReply();
  draftsReady = true;
  flushDrafts();
  // A `web+reply:` link asks for the composer too; a profile has no post to reply to.
  if (wantsReply && app.resolved && !app.resolved.isActor) await openReply(app.cardActor);
  // The Android home-screen shortcut: reading the clipboard needs a tap, so only bring Paste forward.
  if (pasteShortcut && !shared && app.usable.length) {
    await tick();
    byId("paste-link")?.focus();
  }
}

/**
 * Reads the saved accounts and the address, finishes a sign-in that is returning, opens a shared
 * link, and then brings accounts that are due up to date.
 */
export function start() {
  return run()
    .then(() => {
      for (const account of app.accounts.filter((item) => isStale(item))) {
        void refreshDetails(account.actor);
      }
    })
    .catch((error) => {
      showProblem("auth", error, "Something went wrong");
    })
    .finally(() => {
      // Drafts typed from here on are kept, even if start-up ended early.
      draftsReady = true;
    });
}
