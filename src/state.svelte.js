// The app's reactive state and everything that changes it. Components read `app` and call the
// functions below; the protocol itself lives in lib/ and knows nothing about the page.

import { tick } from "svelte";
import { currentId, otherIds, selectAccount } from "./lib/accounts.js";
import { previewTarget } from "./lib/activitypub/activity.js";
import { parseAtLink } from "./lib/atproto/link.js";
import { previewAtLink } from "./lib/atproto/read.js";
import { activityKey, backendFor, can } from "./lib/backend.js";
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
import { actorForHandle, repostable } from "./lib/discovery.js";
import { openLink } from "./lib/open.js";
import { Problem, problemOf } from "./lib/problem.js";
import { isStale, refreshProfile } from "./lib/refresh.js";
import { canResize, resizeImage } from "./lib/resize.js";
import { requestSignal, setRequestSignal } from "./lib/signal.js";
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
const blankDraft = () => ({ text: "", images: [], language: "", visibility: null, key: null });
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
// A second switch this soon after one is a double tap on circles that have just traded places.
const SWITCH_GUARD = 400;

class AppState {
  // In the order they were connected, which is the order the Accounts sheet lists them in.
  accounts = $state.raw([]);
  current = $state.raw(null);
  // The ids of the other accounts, in the order the header shows them.
  others = $state.raw([]);
  // The loaded post or profile. Raw, so a slow task can tell it is still the same object.
  resolved = $state.raw(null);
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
  targetInvalid = $state.raw(false);
  targetDescribedBy = $state.raw(null);
  accountValue = $state.raw("");
  accountInvalid = $state.raw(false);
  profileLinkMode = $state.raw(false);

  // The two things to do, as tabs: "react" (open a post or profile and act on it, replying included) and
  // "post" (a new post, with no reference). Both panels stay in the page, so a draft and the loaded post
  // survive a switch. A reply and a new post each keep their own draft.
  tab = $state.raw("react");
  replyOpen = $state.raw(false);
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

  get reauth() {
    return Boolean(this.current?.needsReauth);
  }

  get view() {
    if (this.unsupported) return "unsupported";
    if (!this.current) return "signed-out";
    return this.resolved && !this.reauth ? "loaded" : "ready";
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

// The link each account last loaded, as that account's server returned it. Its ids belong to that
// server, so it is never shared between accounts; switching back to one reuses it.
const loadedFor = new Map();

let liveSection = null;
let liveMessage = "";
let switchedAt = -SWITCH_GUARD;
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

/** What the button reads once the action is sent. */
export function doneLabel(name) {
  return ACTIONS[name].done ?? ACTIONS[name].idle;
}

/** What an action already sent for the loaded target (and the current account) returned, if any. */
export function sentFor(action) {
  const { resolved, current } = app;
  return resolved && current ? app.done[activityKey(current.actor, resolved, action)] : undefined;
}

/** Why an action can't be used on the loaded post, or "" when it can. */
export function lockedReason(name) {
  const object = app.resolved;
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
export async function explainLocked(name) {
  const reason = lockedReason(name);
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
    const enabled = [...document.querySelectorAll("#action-controls button:not(:disabled)")];
    focusFirst(...enabled, byId("post-url"), byId("account-active"));
  }
}

// --- Accounts and the page address -------------------------------------------------------------------

// The account the drafts were last written for.
let draftsFor = null;

function refresh() {
  const store = readStore();
  app.accounts = Object.values(store.accounts);
  const selected = currentId(store);
  app.current = app.accounts.find((account) => account.actor === selected) ?? null;
  app.others = otherIds(store);
  if (app.current?.actor !== draftsFor) {
    draftsFor = app.current?.actor ?? null;
    adaptDrafts();
  }
  return app.current;
}

// A new account has its own limits and may not take images: what it can't take is removed, and the Post tab
// says so. A chosen visibility stays in the draft; the composer says when this account sends it differently
// or not at all (`visibilityNote`).
function adaptDrafts() {
  setDrafts({
    reply: { ...app.drafts.reply, key: null },
    post: { ...app.drafts.post, key: null },
  });
  clearImageNote("reply");
  clearImageNote("post");
  if (!app.current) return;
  const room = can(app.current, "images") ? maxImages() : 0;
  let removed = 0;
  const trimmed = (draft) => {
    const kept = draft.images.filter((image) => !kindProblem(image.file, limits())).slice(0, room);
    removed += draft.images.length - kept.length;
    return { ...draft, images: kept };
  };
  const reply = trimmed(app.drafts.reply);
  const post = trimmed(app.drafts.post);
  if (!removed) return;
  setDrafts({ reply, post });
  const note = `${removed === 1 ? "An image was" : `${removed} images were`} removed: this account’s server can’t take ${removed === 1 ? "it" : "them"}.`;
  setMessage("post", { status: note });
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
  app.current = app.accounts.find((account) => account.actor === app.current?.actor) ?? null;
}

/**
 * Reads an account's details again in the background, once per page load: no busy state and no
 * message, whatever happens.
 */
export async function refreshDetails(actorId) {
  if (refreshed.has(actorId)) return;
  refreshed.add(actorId);
  try {
    if (await refreshProfile(actorId, backendFor)) showRefreshed(actorId);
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
  app.outbox = null;
  app.replyOpen = false;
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
  { key, busyLabel, announce, title, actions, cancellable = false } = {},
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
    const previous = app.current?.actor;
    try {
      const selected = refresh();
      // A draft is kept when its own session ends: Reconnect saves it for the return.
      const keepDraft =
        (section === "reply" || section === "post") &&
        selected?.needsReauth &&
        previous === selected.actor;
      if (!keepDraft && (selected?.needsReauth || previous !== selected?.actor)) resetPreview(true);
      // The session-ended screen says it already; don't repeat it as this task's error.
      if (failure?.sessionEnded) clearMessages(section);
    } catch {
      resetPreview(true);
    }
    return false;
  } finally {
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
    },
  );
  if (started) return;
  app.accountInvalid = true;
  byId("account-input")?.focus();
}

export function reauthenticate() {
  const account = app.current;
  if (!account) return;
  flushDrafts();
  void runTask(
    "reauth",
    "",
    () => authorize(account.actor, { target: app.targetValue.trim(), reconnect: true }),
    {
      key: "reauth-sign-in",
      busyLabel: "Looking up…",
      cancellable: true,
      title: "Couldn’t reconnect",
      actions: [{ label: "Try again", run: reauthenticate }],
    },
  );
}

// --- Accounts sheet ----------------------------------------------------------------------------------

const focusCurrentRow = () => byId("account-list")?.querySelector('[aria-current="true"]')?.focus();

/** Opens the sheet on the current account. `keepMessages` is for a failed return from sign-in. */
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
  focusCurrentRow();
}

export function closeAccountsSheet() {
  if (!app.busy) app.accountsOpen = false;
}

export function accountsClosed() {
  app.removing = null;
  focusFirst(byId(sheetOpener), byId("account-active"), byId("account-input"));
}

/**
 * Switches accounts, says so, and reopens the link for the new one. One that needs reconnecting shows
 * its card instead: only that card's button leaves the page.
 */
export async function switchAccount(actorId) {
  if (app.busy || performance.now() - switchedAt < SWITCH_GUARD) return;
  if (actorId === app.current?.actor) {
    app.accountsOpen = false;
    return;
  }
  clearMessages("actions");
  clearMessages("reauth");
  const switched = await runTask(
    "lookup",
    "",
    async () => {
      await useStore((store) => {
        if (!store.accounts[actorId]) throw new Error("That account was removed in another tab.");
        selectAccount(store, actorId);
        saveStore(store);
      });
      refresh();
    },
    { key: `switch:${actorId}`, title: "Couldn’t switch accounts" },
  );
  if (!switched) return;
  switchedAt = performance.now();
  sheetOpener = "account-active";
  app.accountsOpen = false;
  // The sheet has to be gone first: the page behind it is inert, so nothing there is announced.
  await tick();
  byId("account-active")?.focus({ preventScroll: true });
  setMessage("actions", { status: `Switched to ${app.current.handle}.` });
  if (app.current.needsReauth) {
    resetPreview(true);
    return;
  }
  const loaded = loadedFor.get(app.current.actor);
  if (loaded && loaded.href === app.targetValue.trim()) {
    resetPreview(true);
    app.resolved = loaded.object;
    app.resolvedFor = loaded.href;
  } else if (app.targetValue) await findTarget({ keepNotice: true });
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
  const wasCurrent = actorId === app.current?.actor;
  const removed = await runTask(
    "sheet",
    "",
    async () => {
      await useStore((store) => {
        // The first circle takes over from a removed current account.
        const next = currentId(store) === actorId ? otherIds(store)[0] : currentId(store);
        delete store.accounts[actorId];
        // The app registered on a server goes with the last account there, secret and all.
        forgetUnusedClient(store, actorId);
        loadedFor.delete(actorId);
        store.selectedActorId = next ?? null;
        store.others = otherIds(store);
        saveStore(store);
      });
      if (wasCurrent) resetPreview();
      refresh();
    },
    { title: "Couldn’t remove the account" },
  );
  if (!removed) return;
  if (!app.current) {
    app.accountsOpen = false;
    // Drafts are kept for an account; with none left they would only be shown to whoever signs in next.
    forgetDrafts();
    return;
  }
  await tick();
  focusCurrentRow();
}

// --- Open a link -------------------------------------------------------------------------------------

export function onTargetInput(value) {
  app.targetValue = value;
  app.targetInvalid = false;
  app.targetDescribedBy = null;
  clearMessages("lookup");
  dropTargetParam();
}

function markTargetInvalid() {
  app.targetInvalid = true;
  app.targetDescribedBy = `${SLOTS.lookup.error}-text`;
}

/** `keepNotice` leaves the actions' status line, for the word that an account was switched. */
export async function findTarget({ keepNotice = false } = {}) {
  if (app.busy || !app.current) return;
  if (app.current.needsReauth) {
    focusFirst(byId("reauth-sign-in"));
    return;
  }
  // What is on screen stays until the new link arrives; only the answers about it are dropped.
  if (!keepNotice) clearMessages("actions");
  clearMessages("reply");
  app.replyOpen = false;
  setDrafts({ ...app.drafts, reply: blankDraft() });
  clearImageNote("reply");
  setRestored("reply", "");
  app.targetInvalid = false;
  app.targetDescribedBy = null;
  // A link, or a handle that WebFinger turns into a profile link first.
  const typed = app.targetValue.trim();
  let target = httpsUrl(typed);
  const handle = target ? null : parseHandle(typed);
  if (!target && !handle) {
    app.resolved = null;
    fail(
      "lookup",
      "That isn’t a link or a handle.",
      "Enter a link that starts with https://, or a handle like @you@example.com.",
    );
    markTargetInvalid();
    byId("post-url")?.focus();
    return;
  }
  if (target) setTarget(target);
  const actorId = app.current.actor;
  const found = await runTask(
    "lookup",
    "",
    async ({ signal }) => {
      if (handle) {
        const profile = new URL(await actorForHandle(handle));
        if (signal.aborted || app.current?.actor !== actorId || app.targetValue.trim() !== typed) {
          return;
        }
        target = profile;
        setTarget(target);
      }
      const object = await withSession(actorId, (account, renew) =>
        openLink(target.href, (href) => backendFor(account).resolve(account, href, renew)),
      );
      if (signal.aborted || app.current?.actor !== actorId || app.targetValue !== target.href) {
        return;
      }
      app.resolved = object;
      app.outbox = null;
      app.resolvedFor = target.href;
      loadedFor.set(actorId, { href: target.href, object });
      adoptHeldReply();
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
    },
  );
  if (found) return;
  // A link that didn't open leaves nothing on screen that belongs to the link in the field.
  app.resolved = null;
  if (app.current && !app.current.needsReauth) {
    // Only a shown problem makes the field invalid; a cancelled lookup says "Cancelled." and leaves
    // nothing for aria-describedby to point at.
    if (app.messages.lookup.problem) markTargetInvalid();
    byId("post-url")?.focus();
  }
}

// Paste sits inside the link field: it reads the clipboard, fills the field and opens the link at once.
export async function pasteLink() {
  if (app.busy || !app.current) return;
  const previous = app.targetValue;
  const copied = await readClipboard();
  if (app.busy || !app.current || app.targetValue !== previous) return;
  const target = httpsUrl(copied ?? "")?.href ?? (parseHandle(copied ?? "") ? copied.trim() : null);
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
  if (app.busy || !app.current) return;
  const text = event.clipboardData?.getData("text").trim() ?? "";
  const target = /\s/u.test(text)
    ? null
    : (httpsUrl(text)?.href ?? (parseHandle(text) ? text : null));
  if (!target) return;
  event.preventDefault();
  onTargetInput(target);
  void findTarget();
}

// --- The author's posts ------------------------------------------------------------------------------

async function loadOutbox(cursor) {
  const target = app.resolved;
  if (!target?.outbox || !app.current) return false;
  const actorId = app.current.actor;
  const owner = target.outbox;
  return runTask(
    "actions",
    "",
    async () => {
      const page = await withSession(actorId, (account, renew) =>
        backendFor(account).outbox(account, target, renew, cursor),
      );
      if (app.current?.actor !== actorId || app.resolved !== target) return;
      const kept = cursor && app.outbox?.owner === owner ? app.outbox.items : [];
      app.outbox = { owner, items: [...kept, ...page.items], next: page.next };
      return kept.length + page.items.length ? "" : "No posts to show.";
    },
    { key: "outbox", busyLabel: "Loading…", title: "Couldn’t load the posts" },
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
export async function perform(action) {
  if (!app.resolved || !app.current || app.busy) return;
  const actorId = app.current.actor;
  const object = app.resolved;
  const labels = ACTIONS[action];
  await runTask(
    "actions",
    "",
    async () => {
      const result = await withSession(actorId, (account, renew) =>
        backendFor(account).act(account, action, object, renew),
      );
      app.done = { ...app.done, [activityKey(actorId, object, action)]: result };
      const same = app.current?.actor === actorId && app.resolved === object;
      if (!same) return `${labels.noun} sent for the earlier link.`;
      const message = `${labels.sent} as @${app.current.handle}.`;
      // The button now reads as done and presses back to undo; say so only when it can't.
      return result.undo ? message : `${message} This server doesn’t allow undo from here.`;
    },
    {
      key: `act:${action}`,
      busyLabel: labels.doing,
      title: `Couldn’t ${labels.verb}.`,
    },
  );
  void settleFocus();
}

export async function undoLast(action) {
  const sent = sentFor(action);
  if (!sent?.undo || app.busy || !app.current) return;
  const actorId = app.current.actor;
  const object = app.resolved;
  const undone = await runTask(
    "actions",
    "",
    async () => {
      await withSession(actorId, (account, renew) =>
        backendFor(account).undo(account, sent, renew),
      );
      const { [activityKey(actorId, object, action)]: _removed, ...rest } = app.done;
      app.done = rest;
      return app.current?.actor === actorId && app.resolved === object
        ? `${ACTIONS[action].undone}.`
        : "";
    },
    { key: `undo:${action}`, busyLabel: "Undoing…", title: "Couldn’t undo." },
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
    };
  }
  try {
    if (Object.keys(saved).length) localStorage.setItem(DRAFTS_KEY, JSON.stringify(saved));
    else localStorage.removeItem(DRAFTS_KEY);
  } catch {
    // The drafts then last until the page closes.
  }
}

const hasContent = (draft) => Boolean(draft.text.trim()) || draft.images.length > 0;

/** The drafts saved by an earlier visit, checked for shape; nothing for a missing or damaged record. */
function readSavedDrafts() {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFTS_KEY)) ?? {};
    const keep = (draft) =>
      typeof draft?.text === "string" &&
      (draft.text.trim() || draft.images > 0 || draft.language || draft.visibility)
        ? {
            target: String(draft.target ?? ""),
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

/** What the account's API can send for who sees a new post. */
const allowedVisibilities = () =>
  backendFor(app.current)?.visibilities?.(app.current) ?? ["public"];

const visibilityLabel = (value) => VISIBILITIES.find((choice) => choice.value === value)?.label;

export const profileComposer = (mode) => mode === "reply" && app.resolved?.isActor === true;
const isReply = (mode) => mode === "reply" && !profileComposer(mode);

/** What was asked for: the choice made for the draft, else for a new post that of the last one sent. */
const wantedVisibility = (mode) =>
  app.drafts[mode].visibility ?? (isReply(mode) ? null : app.lastVisibility);

/** Who can see the new post; null when the account can send nothing as narrow as what was asked for. */
const postVisibility = (mode) =>
  usableVisibility(wantedVisibility(mode), allowedVisibilities(), "public");

/**
 * Where a reply starts: never wider than the post it answers, and never wider than the account's own
 * setting (as Mastodon's composer does), so someone who keeps their posts to followers doesn't publish a
 * reply to a public post without choosing to.
 */
function replyStart() {
  const own = allowedVisibilities().includes(app.current?.visibility)
    ? app.current.visibility
    : undefined;
  return stricterVisibility(app.resolved?.visibility, own);
}

const replyValues = () =>
  replyChoices(app.resolved?.visibility, replyStart(), allowedVisibilities());

/** Who can see the reply: the choice made for it, else where it starts; null as for a new post. */
function replyVisibility() {
  return usableVisibility(wantedVisibility("reply"), replyValues(), replyStart());
}

export const visibilityOf = (mode) => (isReply(mode) ? replyVisibility() : postVisibility(mode));

/** A verified target is available only in the contextual React composer. */
export const mentionHandle = (mode) =>
  mode === "reply" && app.resolved?.author ? app.resolved.mention : "";

export function mentionNote(mode) {
  const handle = mentionHandle(mode);
  if (!handle || !isReply(mode) || app.current?.type !== "mastodon") return "";
  const visibility = visibilityOf(mode);
  if (visibility === "private" || visibility === "direct") {
    return "If missing, the author’s mention is added on send so they can receive this reply.";
  }
  return "A reply can appear in the thread without notifying the author.";
}

/** The choices of who can see a draft: what the API sends, and for a reply nothing wider than its post. */
export function visibilityChoices(mode) {
  const values = isReply(mode) ? replyValues() : allowedVisibilities();
  return VISIBILITIES.filter((choice) => values.includes(choice.value));
}

/** Why the composer shows something other than what was asked for, or "" when it shows just that. */
export function visibilityNote(mode) {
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

/** True when the API of the account in use takes images. */
export const canAttachImages = () => can(app.current, "images");

/** What the account's server limits in a post, when it has said (Mastodon-compatible servers do). */
const limits = () => app.current?.limits;

/** The most images a post holds on the account's server. */
export const maxImages = () => limits()?.images ?? MAX_IMAGES;

/**
 * How long the outgoing text is: `used` characters of the server's `max`, counted as the server counts
 * them, or the number of graphemes when the server states no limit.
 */
export function characters(mode) {
  const max = limits()?.characters ?? null;
  const { text } = app.drafts[mode];
  if (!max) return { used: countGraphemes(text.trim()), max };
  const reply = isReply(mode) ? app.resolved : null;
  const outgoing = backendFor(app.current)?.composeText?.(text, reply, visibilityOf(mode)) ?? text;
  return { used: countCharacters(outgoing, limits()?.urlLength), max };
}

/** Whether a draft is past the server's limit, so sending it would only be refused. */
export function overLimit(mode) {
  const { used, max } = characters(mode);
  return max ? used > max : false;
}

export async function openReply() {
  if (app.busy || !app.resolved) return;
  clearMessages("reply");
  app.replyOpen = true;
  await tick();
  const field = byId("reply-text");
  field?.focus();
  field?.setSelectionRange(field.value.length, field.value.length);
}

/** Closes the reply form, keeping its draft, and gives focus back to Reply. */
export async function closeReply() {
  if (app.busy) return;
  app.replyOpen = false;
  await tick();
  focusFirst(byId("write-reply"));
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
  forgetRestoredIfEmpty(mode);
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
    const problem = kindProblem(file, limits());
    if (problem) notes.push(problem);
    return !problem;
  });
  const room = maxImages() - app.drafts[mode].images.length;
  const added = usable.slice(0, room).map((file) => {
    imageCount += 1;
    return { key: imageCount, file, alt: "" };
  });
  if (added.length) patchDraft(mode, { images: [...app.drafts[mode].images, ...added] });
  if (usable.length > room) notes.push(`A post holds ${imageCountOf(maxImages())} at most.`);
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
export function oversize(image) {
  if (!tooLarge(image.file, limits())) return null;
  return {
    size: megabytes(image.file.size),
    max: megabytes(limits().imageBytes),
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
  const max = limits()?.imageBytes;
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

/** Whether a draft can be sent: it has words or an image, someone to be seen by and no image too large. */
export const draftReady = (mode) =>
  !overLimit(mode) &&
  Boolean(visibilityOf(mode)) &&
  !(canAttachImages() && app.drafts[mode].images.some((image) => oversize(image))) &&
  (Boolean(app.drafts[mode].text.trim()) ||
    (canAttachImages() && app.drafts[mode].images.length > 0));

/** Sends a draft as a reply or a new post. The draft goes, and a reply's form closes, only once sent. */
export async function sendCompose(mode) {
  if (app.busy || !app.current || !draftReady(mode)) return;
  const draft = app.drafts[mode];
  const { text } = draft;
  const images = canAttachImages() ? draft.images : [];
  if (mode === "reply" && !app.resolved) return;
  const reply = isReply(mode) ? app.resolved : null;
  const profile = profileComposer(mode) ? app.resolved : null;
  // The same draft sent again after an unclear answer carries the same key, so it can't post twice.
  const idempotencyKey = draft.key ?? randomString();
  patchDraft(mode, { key: idempotencyKey });
  const visibility = visibilityOf(mode);
  const actorId = app.current.actor;
  const labels = ACTIONS[reply ? "reply" : "post"];
  let message = "";
  const sent = await runTask(
    mode,
    "",
    async () => {
      await withSession(actorId, (account, renew) =>
        backendFor(account).compose(
          account,
          {
            text,
            language: draft.language,
            images,
            reply,
            profile,
            idempotencyKey,
            visibility,
          },
          renew,
        ),
      );
      const reach = visibilityLabel(visibility)?.toLowerCase();
      message =
        app.current?.actor === actorId
          ? `${labels.sent} as @${app.current.handle} (${reach}).`
          : `${labels.noun} sent for the earlier account.`;
      // A reply's form closes and the message goes to the actions; a post's stays in its own tab.
      return mode === "post" ? message : "";
    },
    {
      key: `${mode}-send`,
      busyLabel: labels.doing,
      title: `Couldn’t ${labels.verb}.`,
    },
  );
  if (sent) {
    if (!reply) rememberVisibility(visibility);
    setDrafts({ ...app.drafts, [mode]: blankDraft() });
    clearImageNote(mode);
    setRestored(mode, "");
    if (mode === "reply") {
      app.replyOpen = false;
      setMessage("actions", { status: message });
      // Back to Reply, as Cancel does: the first action is Like, where a second Enter would like the post.
      await tick();
      if (document.activeElement === document.body) focusFirst(byId("write-reply"));
    }
  } else if (mode === "post" || app.replyOpen) void focusProblem(mode);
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
    const { text, language, visibility, key } = saved.post;
    patchDraft("post", { text, language, visibility, key });
    if (text.trim() || saved.post.images) {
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
  if (heldReply.target === app.resolvedFor) {
    const { text, language, visibility, key } = heldReply;
    patchDraft("reply", { text, language, visibility, key });
    if (text.trim() || heldReply.images) {
      // The form opens, so the draft and what is said about it are in view.
      app.replyOpen = true;
      const kind = app.resolved.isActor ? "Post" : "Reply";
      setRestored("reply", `${kind} draft restored.${missingImages(heldReply.images)}`);
    }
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

export function resetData() {
  forgetDrafts();
  resetStore();
  location.reload();
}

// --- Start-up ----------------------------------------------------------------------------------------

function onStorage(event) {
  if (event.key !== STORE_KEY && event.key !== null) return;
  const previous = app.current?.actor;
  try {
    const selected = refresh();
    if (previous !== selected?.actor || selected?.needsReauth) resetPreview();
    // No account left (removed in another tab): an open list of accounts has nothing to show.
    if (!selected && app.accountsOpen) app.accountsOpen = false;
  } catch (error) {
    resetPreview();
    app.unsupported = checkSupport();
    if (!app.unsupported) {
      showProblem(app.current ? "actions" : "auth", error, "Couldn’t read your accounts");
    }
  }
}

/**
 * Shows a shared link's post before sign-in, read from its own server. Best effort: a server that
 * blocks this page, or a link that isn't Fediverse data, leaves the plain "Shared link" card.
 */
async function loadPreview(value) {
  const target = httpsUrl(value);
  if (!target) return;
  try {
    // A Bluesky link is read from its public address; any other is asked as ActivityPub.
    const object = parseAtLink(target.href)
      ? await previewAtLink(target.href, requestSignal())
      : await previewTarget(target.href);
    if (!app.current && app.targetValue === value) app.preview = object;
  } catch {
    app.preview = null;
  }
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
  const shared = sharedLink(callback.searchParams);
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
    if (app.current) void openAccountsSheet(true);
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
      { key: "continue", busyLabel: "Connecting…", title: "Connection failed" },
    );
    if (!signedIn) {
      app.accountInvalid = true;
      return;
    }
    app.accountsOpen = false;
  }
  if (app.targetValue && app.current && !app.current.needsReauth) await findTarget();
  else if (app.targetValue && !app.current) void loadPreview(app.targetValue);
  adoptHeldReply();
  draftsReady = true;
  flushDrafts();
  // A `web+reply:` link asks for the composer too; a profile has no post to reply to.
  if (wantsReply && app.resolved && !app.resolved.isActor) await openReply();
  // The Android home-screen shortcut: reading the clipboard needs a tap, so only bring Paste forward.
  if (pasteShortcut && !shared && app.current && !app.current.needsReauth) {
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
