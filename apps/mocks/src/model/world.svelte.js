// The one simulated model. Every screen reads it and every mutation is a plain method here, so a
// like in the iPhone Share sheet shows as Liked in the iPad app (same `World`).
// `World` is an instance (not a module singleton) so the gallery's "Screens" index can hold one
// world per step. Screens get theirs from context (see ../devices/context.js).
import { ACCOUNTS, BLUESKY, LANGUAGES, NETWORKS, SERVERS, TARGETS, UNSUPPORTED_SERVERS, VISIBILITIES, addr } from "./fixtures.js";

/** Timing for simulated network work; `instant` makes everything synchronous (screenshots, tests). */
export const timing = { instant: false, slow: 1600, normal: 450 };

/** Length in user-perceived characters (atproto counts graphemes, so an emoji or an accented letter is one). @param {string} text */
const graphemes = (text) => [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text)].length;

/** @param {() => void} fn @param {number} ms */
function later(fn, ms) {
  if (timing.instant) fn();
  else setTimeout(fn, ms);
}

let nextId = 1;
const uid = () => `x${nextId++}`;

/** @typedef {'iphone'|'ipad'|'mac'} DeviceId */
/** @typedef {'ok'|'offline'|'slow'|'refused'} Network */
/** @typedef {'like'|'repost'|'bookmark'|'follow'} ActionKind */

/** @returns {{ liked: boolean, reposted: boolean, bookmarked: boolean, follow: 'no'|'requested'|'yes' }} */
const blankReaction = () => ({ liked: false, reposted: false, bookmarked: false, follow: "no" });

export const emptyDraft = () => ({
  mode: /** @type {'post'|'reply'|'link'|'photos'} */ ("post"),
  text: "",
  visibility: "public",
  language: "en",
  images: /** @type {{ id: string, hue: number, scene: string, alt: string }[]} */ ([]),
  /** The post or profile this reply or mention is about (a fixture id); shown above the text as the same card as in the Share card. */
  about: "",
  /** Mention suggested from the page's fediverse:creator, until the person removes it. */
  mention: "",
  /** Selected text quoted in the post. */
  quote: "",
  link: "",
  /** Account ids to post from. Empty means "the current account". Not remembered between posts. */
  from: /** @type {string[]} */ ([]),
  /** Per-account outcome after Post, when more than one account was chosen. */
  results: /** @type {null|{ accountId: string, state: 'sending'|'posted'|'failed', message?: string, note?: string }[]} */ (null),
  sending: false,
  /** Progress words while sending ("Uploading image 2 of 3…"). */
  stage: "",
  error: /** @type {null|{ title: string, message: string }} */ (null),
  imageNotice: /** @type {string} */ (""),
});

const freshUi = () => ({
  /** What the phone is showing behind everything: the app the person was in. */
  host: /** @type {'home'|'safari'|'photos'|'feditap'|'shortcuts'|'control'|'actionbutton'|'spotlight'|'mail'} */ ("safari"),
  /** Fixture shown in the Safari host. */
  hostTarget: "post",
  /** Photos host: ids of selected pictures. */
  photosSelected: /** @type {number[]} */ ([]),
  /** The system share sheet, then the FediTap extension inside it. */
  share: /** @type {null|'system'|'ext'} */ (null),
  /** What was shared: fixture id, or 'photos'. */
  shareTarget: "post",
  /** True while the extension is still fetching the shared link. */
  loading: false,
  extView: /** @type {'target'|'reply'|'write'|'photos'} */ ("target"),
  busy: /** @type {null|ActionKind|'send'} */ (null),
  /** The account whose card the busy action belongs to. */
  busyId: "",
  /** An error card in place of the post or in the composer. */
  problem: /** @type {null|{ kind: 'offline'|'refused'|'notfound'|'plain'|'ended'|'unsupported', retry?: boolean }} */ (null),
  /** Inline status: shown in the account's card when it has an `accountId` ("Reply Sent" with View Reply, "Couldn't Like" with Try Again), else under the cards. No toast. `tone: 'bad'` is a failed action (red). */
  status: /** @type {null|{ id: string, text: string, tone?: 'ok'|'bad', accountId?: string, view?: boolean, retry?: { kind: ActionKind, targetId: string, accountId: string } }} */ (null),
  /** Sign-in: system alert, then the server's browser page. */
  auth: /** @type {null|{ stage: 'alert'|'browser'|'finishing', host: string, accountId: string, network?: 'fediverse'|'atproto', handle?: string, service?: string }} */ (null),
  app: {
    tab: /** @type {'open'|'recent'|'settings'} */ ("open"),
    /** Mac: the destination the main window shows while the Settings window is in front. */
    main: /** @type {'open'|'recent'} */ ("open"),
    /** First launch pages: connect an account, then turn on the Share sheet. */
    onboarding: /** @type {null|'welcome'|'enable'} */ (null),
    sheet: /** @type {null|'compose'|'connect'|'confirmRemove'|'drafts'} */ (null),
    /** Pushed screen inside Settings (Accounts and an account are inside Settings; on the Mac they are its Accounts pane). */
    route: /** @type {null|'accounts'|'account'|'defaults'|'about'|'shortcuts'|'safari'} */ (null),
    /** The account whose page is pushed (route 'account'). */
    accountId: /** @type {null|string} */ (null),
    /** Link currently open in the React tab. */
    openTarget: /** @type {null|string} */ (null),
    /** Text in the paste field. */
    field: "",
    removeId: /** @type {null|string} */ (null),
  },
  /** Mac: the Dock offers a draft from another device (Handoff). */
  handoff: false,
  /** iPad: one app full screen, or Safari and FediTap side by side (Split View). */
  layout: /** @type {'full'|'split'} */ ("full"),
  /** iPad: a link is being dragged from Safari (a drop onto the composer adds it). */
  dragging: false,
  /** iPad: the keyboard shortcut overlay held open with ⌘. */
  shortcuts: false,
  /** Mac: which menu-bar menu is open, which submenu, and the page context menu's Services submenu. */
  mac: { menu: "", sub: "", ctxSub: "" },
  /** The composer's pushed "Post From" list, and the pushed description editor (index of the image). */
  fromOpen: false,
  alt: /** @type {null|number} */ (null),
  /** Cancel on a composer with text: the Delete Draft / Save Draft dialog. */
  discard: false,
  /** The Share card asked to close while a post was still sending. */
  closeEarly: false,
  /** Safari extension (1.1): popup open, iPhone page menu, page context menu (Mac), the all-websites permission alert,
   *  a check in progress, and a web+ link that opened the popup over the page. */
  sx: { popup: false, menu: false, context: false, perm: false, checking: false, weblink: false },
  /** Text selected on the Safari page (article quote). */
  selection: false,
  /** The selected text is a link (Services › Open in FediTap applies). */
  selectedLink: false,
  /** Prefill for Connect after a failed attempt. */
  connectError: /** @type {null|{ kind: 'notfound'|'denied'|'offline', host: string }} */ (null),
  connectField: "",
  /** The account card the Mac's Post menu and shortcuts act on (empty: the top card). */
  focusId: "",
  /** Shortcuts / system screens. */
  system: /** @type {null|'shortcuts-list'|'shortcuts-action'|'control-gallery'|'action-button'|'macmenu'|'macservices'|'weblink'} */ (null),
});

export class World {
  device = $state(/** @type {DeviceId} */ ("iphone"));
  /** The account list that syncs through iCloud. */
  accounts = $state(/** @type {import('./fixtures.js').Account[]} */ (structuredClone(ACCOUNTS)));
  /** Per-device Keychain tokens: which accounts are connected on which device. */
  connected = $state({ iphone: ["mira"], ipad: /** @type {string[]} */ ([]), mac: /** @type {string[]} */ ([]) });
  activeId = $state("mira");
  sync = $state(true);
  network = $state(/** @type {Network} */ ("ok"));
  /** Accounts whose token on this device was revoked. */
  ended = $state(/** @type {string[]} */ ([]));
  reactions = $state(/** @type {Record<string, ReturnType<typeof blankReaction>>} */ ({}));
  outbox = $state(/** @type {{ id: string, text: string, accountId: string, time: string, pending?: boolean }[]} */ ([]));
  /** The action the person had started when the session ended; ready (never sent) after reconnecting. */
  readyAction = $state(/** @type {null|{ kind: ActionKind, targetId: string, accountId: string }} */ (null));
  /** Safari extension: detection (opt-in, all-websites access) is on. */
  sxDetect = $state(false);
  drafts = $state(/** @type {(ReturnType<typeof emptyDraft> & { id: string, updated: string })[]} */ ([]));
  defaults = $state({ visibility: "public", language: "en", confirmBeforeSending: false });
  /** An action interrupted by an ended session, completed once the person reconnects. */
  pending = $state(/** @type {null|{ kind: ActionKind, targetId: string, accountId: string }} */ (null));
  /** The composer inside the Share extension, and the one in the app. */
  extDraft = $state(emptyDraft());
  appDraft = $state(emptyDraft());
  ui = $state(freshUi());
  /** Servers that currently don't answer (a single-server outage, unlike `network`). */
  down = $state(/** @type {string[]} */ ([]));
  /** Accounts whose own server is still being asked about the shown post ("Looking Up on blog.example…"). */
  lookups = $state(/** @type {Record<string, 'loading'>} */ ({}));
  /** Account ids, most recently used first (the order of the action cards). */
  lastUsed = $state(/** @type {string[]} */ ([]));

  /** Back to a known baseline: signed in as Mira on this device, nothing liked, nothing open. */
  reset() {
    this.accounts = structuredClone(ACCOUNTS);
    this.connected = { iphone: [], ipad: [], mac: [] };
    this.connected[this.device] = ["mira"];
    this.activeId = "mira";
    this.sync = true;
    this.network = "ok";
    this.ended = [];
    this.reactions = {};
    this.outbox = [];
    this.drafts = [];
    this.defaults = { visibility: "public", language: "en", confirmBeforeSending: false };
    this.pending = null;
    this.readyAction = null;
    this.sxDetect = false;
    this.down = [];
    this.lookups = {};
    this.lastUsed = [];
    this.extDraft = emptyDraft();
    this.appDraft = emptyDraft();
    this.ui = freshUi();
  }

  // ---- lookups -------------------------------------------------------------------------------

  /** @param {string} id */
  target(id) {
    return TARGETS[id];
  }

  /** @param {string} id */
  account(id) {
    return this.accounts.find((a) => a.id === id);
  }

  /** Accounts that have a token on this device. */
  get here() {
    return this.accounts.filter((a) => this.connected[this.device].includes(a.id));
  }

  /** Accounts in the iCloud list without a token on this device (shown as "Connect on this iPad"). */
  get elsewhere() {
    return this.accounts.filter((a) => !this.connected[this.device].includes(a.id));
  }

  get active() {
    return this.here.find((a) => a.id === this.activeId) ?? this.here[0] ?? null;
  }

  /** The account card that has focus (Mac menus and shortcuts act on it); the top card, the most recently used account, until another is focused. */
  get focused() {
    return this.here.find((a) => a.id === this.ui.focusId) ?? this.cardAccounts[0] ?? null;
  }

  /** Add the made-up Bluesky account to the iCloud list (flows about it, and several accounts, call this). */
  addBluesky() {
    if (!this.accounts.some((a) => a.id === BLUESKY.id)) this.accounts.push(structuredClone(BLUESKY));
  }

  /** What a page names for each network, as words: "a Fediverse post and a Bluesky post". Empty when the page is the post itself. @param {string} targetId */
  pageNames(targetId) {
    const t = TARGETS[targetId];
    if (!t?.page || !t.objects) return "";
    const names = Object.values(t.objects).map((o) => `a ${o.label}`);
    return names.join(" and ");
  }

  /** The object an account's card acts on when the shared page differs from it ("Bluesky post"), else "". @param {string} targetId @param {import('./fixtures.js').Account} a */
  actsOn(targetId, a) {
    const t = TARGETS[targetId];
    return t?.page ? (t.objects?.[a.network]?.label ?? "") : "";
  }

  /** A word for what a link is on: "Fediverse post", "Bluesky post", or "Both". @param {string} targetId */
  foundWords(targetId) {
    const t = TARGETS[targetId];
    const on = t?.on ?? ["fediverse"];
    const noun = t?.kind === "profile" || t?.kind === "remote" ? "profile" : "post";
    if (on.length > 1) return "Both";
    return `${NETWORKS[on[0]].short} ${noun}`;
  }

  get signedIn() {
    return this.here.length > 0;
  }

  /** @param {import('./fixtures.js').Account|null} a */
  full(a) {
    return a ? addr(a) : "";
  }

  /** @param {string} targetId @param {string} [accountId] */
  reaction(targetId, accountId = this.active?.id ?? "") {
    return this.reactions[`${targetId}|${accountId}`] ?? blankReaction();
  }

  get deviceName() {
    return { iphone: "iPhone", ipad: "iPad", mac: "Mac" }[this.device];
  }

  /** The target currently being shown in the extension or app (null if none). */
  get shownTarget() {
    return this.ui.share === "ext" ? TARGETS[this.ui.shareTarget] : this.ui.app.openTarget ? TARGETS[this.ui.app.openTarget] : null;
  }

  // ---- setup helpers for flows ----------------------------------------------------------------

  /** @param {string[]} ids */
  signInOnDevice(ids, device = this.device) {
    this.connected[device] = [...ids];
    if (ids.length && !ids.includes(this.activeId)) this.activeId = ids[0];
  }

  signOutEverywhere() {
    this.connected = { iphone: [], ipad: [], mac: [] };
  }

  /** Set up Safari showing a fixture and the share sheet open on `stage`. */
  openShare(targetId, stage = /** @type {'system'|'ext'} */ ("ext")) {
    this.ui.host = targetId === "photos" ? "photos" : "safari";
    if (targetId !== "photos") this.ui.hostTarget = targetId;
    this.ui.shareTarget = targetId;
    this.ui.share = stage;
    this.ui.extView = "target";
    this.ui.problem = null;
    this.ui.loading = false;
    this.ui.status = null;
  }

  closeShare() {
    this.ui.share = null;
    this.ui.status = null;
    this.ui.busy = null;
    this.ui.problem = null;
    this.ui.extView = "target";
  }

  /** The person taps FediTap in the system share sheet's app row. */
  chooseFediTapInShare() {
    if (this.ui.shareTarget === "photos") {
      this.ui.share = "ext";
      this.openPhotos();
      return;
    }
    this.ui.share = "ext";
    this.ui.extView = "target";
    this.loadShared();
  }

  /**
   * The extension fetches the link. A post or profile is then looked up by every connected account through its own
   * server, independently: each account's card shows "Looking Up on …", fails or says the session ended on its own, and
   * the post shows as soon as the public fetch or any lookup succeeds.
   */
  loadShared() {
    this.ui.problem = null;
    const t = TARGETS[this.ui.shareTarget];
    if (!this.signedIn) return;
    if (this.network === "offline") {
      this.ui.problem = { kind: "offline", retry: true };
      return;
    }
    const ms = this.network === "slow" ? timing.slow : timing.normal;
    if ((t?.kind === "post" || t?.kind === "profile") && this.network !== "refused") {
      const ids = this.cardAccounts.map((a) => a.id);
      this.lookups = Object.fromEntries(ids.map((id) => [id, /** @type {const} */ ("loading")]));
      this.ui.loading = t.resolution !== "found-on-page";
      ids.forEach((id, i) =>
        later(() => {
          delete this.lookups[id];
          if (this.cardState(id) === "ok" || !Object.keys(this.lookups).length) this.ui.loading = false;
        }, Math.round(ms * (1 + i * 0.6))),
      );
      return;
    }
    this.ui.loading = true;
    later(() => {
      this.ui.loading = false;
      if (this.network === "offline") this.ui.problem = { kind: "offline", retry: true };
      else if (this.network === "refused" || t?.kind === "failing") this.ui.problem = { kind: "refused", retry: true };
      else if (t?.kind === "plain") this.ui.problem = { kind: "plain" };
      else if (t?.kind === "article") this.openWrite();
    }, ms);
  }

  /** The cards' order: most recently used first, then the current account, then the rest. */
  get cardAccounts() {
    const ids = [...this.lastUsed, this.activeId, ...this.here.map((a) => a.id)];
    return [...new Set(ids)].map((id) => this.here.find((a) => a.id === id)).filter((a) => !!a);
  }

  /** Does this account's server offer the action? @param {import('./fixtures.js').Account|undefined|null} a @param {import('./fixtures.js').ActionName} name */
  can(a, name) {
    return !!a?.caps.actions.includes(name);
  }

  /** Is the shown target something this account's network can resolve? A link on another network maps to nothing. @param {string} targetId @param {import('./fixtures.js').Account} a */
  resolvable(targetId, a) {
    const on = TARGETS[targetId]?.on ?? ["fediverse"];
    return on.includes(a.network);
  }

  /** What one account's card shows for the shown post. @param {string} id @returns {'loading'|'ended'|'failed'|'unavailable'|'ok'} */
  cardState(id) {
    if (this.lookups[id]) return "loading";
    if (this.ended.includes(id)) return "ended";
    const a = this.account(id);
    if (a && !this.resolvable(this.ui.shareTarget, a)) return "unavailable";
    return a && this.down.includes(a.server) ? "failed" : "ok";
  }

  /** Try Again on a failed card: asks that server again (the mock lets the server answer this time). @param {string} id */
  retryLookup(id) {
    const a = this.account(id);
    this.lookups[id] = "loading";
    later(() => {
      this.down = this.down.filter((s) => s !== a?.server);
      delete this.lookups[id];
      this.ui.loading = false;
    }, timing.normal);
  }

  /** Sign In on a card whose account is signed out: sign in again, then come back to the same link. @param {string} id @param {'ext'|'app'} where */
  reconnect(id, where) {
    if (where === "ext") {
      this.ui.app.openTarget = this.ui.shareTarget;
      this.closeShare();
      this.ui.host = "feditap";
    }
    this.beginConnect(this.connectInput(this.account(id)), id);
  }

  /** What to type to sign an account in again: its handle when it has one, else its server. @param {import('./fixtures.js').Account|undefined} a */
  connectInput(a) {
    return a?.acct ? a.acct.slice(1) : (a?.server ?? "");
  }

  /** Focus an account's card: the Mac's Post menu and its shortcuts act on it. @param {string} id */
  focusCard(id) {
    this.ui.focusId = id;
  }

  /** @param {string} id */
  noteUsed(id) {
    this.lastUsed = [id, ...this.lastUsed.filter((x) => x !== id)];
  }

  // ---- actions on a post or profile ------------------------------------------------------------

  /** Is this action currently on for the post, as that account? @param {ActionKind} kind @param {string} targetId */
  isOn(kind, targetId, accountId = this.active?.id ?? "") {
    const r = this.reaction(targetId, accountId);
    return kind === "like" ? r.liked : kind === "repost" ? r.reposted : kind === "bookmark" ? r.bookmarked : r.follow !== "no";
  }

  /**
   * Like, Repost, Bookmark or Follow as an account. These are toggles: pressing one that is on turns it off. Runs
   * the simulated network, then flips the state (the button in that account's card changes: filled symbol, new label). On a revoked token, keeps the action to finish after signing in; on a failure the status ("Couldn't Like") carries
   * a Try Again. Success is quiet: the button is the only feedback. There is no toast and no Undo: pressing again undoes.
   * @param {ActionKind} kind @param {string} targetId
   */
  act(kind, targetId, accountId = this.active?.id ?? "") {
    const acct = this.account(accountId) ?? this.active;
    if (!acct || this.ui.busy) return;
    this.ui.status = null;
    this.readyAction = null;
    this.ui.busy = kind;
    this.ui.busyId = acct.id;
    const turnOff = this.isOn(kind, targetId, acct.id);
    later(
      () => {
        this.ui.busy = null;
        this.ui.busyId = "";
        if (this.ended.includes(acct.id)) {
          this.pending = { kind, targetId, accountId: acct.id };
          return;
        }
        if (this.network === "offline" || this.network === "refused" || this.down.includes(acct.server)) {
          this.ui.status = {
            id: uid(),
            tone: "bad",
            accountId: acct.id,
            text: `Couldn’t ${failVerb(kind, turnOff)}`,
            retry: { kind, targetId, accountId: acct.id },
          };
          return;
        }
        this.applyAction(kind, targetId, acct.id, turnOff);
        this.noteUsed(acct.id);
        const done = doneText(kind, this.reaction(targetId, acct.id).follow, turnOff);
        if (turnOff) this.outbox.shift();
        else this.outbox.unshift({ id: uid(), text: `${done} ${labelFor(targetId)}`, accountId: acct.id, time: "now" });
      },
      this.network === "slow" ? timing.slow : timing.normal,
    );
  }

  /** @param {ActionKind} kind @param {string} targetId @param {string} accountId */
  applyAction(kind, targetId, accountId, off = false) {
    const key = `${targetId}|${accountId}`;
    const r = this.reactions[key] ?? blankReaction();
    if (kind === "like") r.liked = !off;
    if (kind === "repost") r.reposted = !off;
    if (kind === "bookmark") r.bookmarked = !off;
    if (kind === "follow") r.follow = off ? "no" : TARGETS[targetId]?.author?.locked ? "requested" : "yes";
    this.reactions[key] = r;
  }

  // ---- composing -----------------------------------------------------------------------------

  /** @param {'ext'|'app'} where */
  draftFor(where) {
    return where === "ext" ? "extDraft" : "appDraft";
  }

  /** Reply composer for the shown post, as the account whose card Reply was pressed in. @param {'ext'|'app'} [where] @param {string} [accountId] */
  openReply(where = "ext", accountId = this.active?.id ?? "") {
    const t = TARGETS[where === "ext" ? this.ui.shareTarget : (this.ui.app.openTarget ?? "")];
    this.ui.status = null;
    this.ui.fromOpen = false;
    const d = { ...emptyDraft(), mode: /** @type {const} */ ("reply"), about: t?.id ?? "", from: [accountId], visibility: this.defaults.visibility, language: this.defaults.language };
    if (t?.author && this.account(accountId)?.caps.mentionInReply !== false) d.text = `${addr(t.author)} `;
    this[this.draftFor(where)] = d;
    if (where === "ext") this.ui.extView = "reply";
    else this.ui.app.sheet = "compose";
  }

  /** A new post that mentions the profile being shown, as the account whose card asked. @param {string} [accountId] */
  openMention(accountId = this.active?.id ?? "") {
    const t = TARGETS[this.ui.shareTarget];
    this.ui.fromOpen = false;
    this.extDraft = { ...emptyDraft(), mode: "post", about: t?.id ?? "", from: [accountId], visibility: this.defaults.visibility, language: this.defaults.language, text: t?.author ? `${addr(t.author)} ` : "" };
    this.ui.extView = "write";
  }

  /** Write a post with the shared link (article or any link), as an account when one's card asked. @param {'ext'|'app'} [where] @param {string} [accountId] */
  openWrite(where = "ext", accountId = this.active?.id ?? "") {
    const t = TARGETS[where === "ext" ? this.ui.shareTarget : (this.ui.app.openTarget ?? "")];
    this.ui.problem = null;
    this.ui.fromOpen = false;
    this[this.draftFor(where)] = {
      ...emptyDraft(),
      from: [accountId],
      mode: "link",
      visibility: this.defaults.visibility,
      language: this.defaults.language,
      link: t?.url ?? "",
      quote: t?.selection && this.ui.selection ? t.selection : "",
      mention: t?.creator ?? "",
    };
    if (where === "ext") this.ui.extView = "write";
    else this.ui.app.sheet = "compose";
  }

  /** A link dropped on the composer (iPad Split View drag and drop, Mac drag onto the window). @param {string} id */
  dropLink(id) {
    const t = TARGETS[id];
    this.ui.dragging = false;
    this.ui.app.sheet = "compose";
    this.appDraft = { ...emptyDraft(), from: [this.active?.id ?? ""], mode: "link", visibility: this.defaults.visibility, language: this.defaults.language, link: t?.url ?? "", mention: t?.creator ?? "" };
  }

  // ---- Mac windows and menus ---------------------------------------------------------------

  /** FediTap › Settings… (⌘,): the Settings window on a pane. @param {'accounts'|'general'|'safari'|'about'} pane */
  macSettings(pane) {
    this.ui.host = "feditap";
    this.ui.app.onboarding = null;
    this.ui.mac.menu = "";
    this.ui.app.tab = "settings";
    this.ui.app.route = pane === "general" ? null : pane;
    this.ui.app.accountId = null;
  }

  /** New Post (⌘N, the toolbar button): the composer as a sheet over the window that has focus. */
  newPost() {
    this.ui.host = "feditap";
    this.ui.mac.menu = "";
    if (this.device === "mac") this.ui.app.tab = this.ui.app.main;
    this.ui.app.sheet = "compose";
    this.ui.discard = false;
    this.appDraft = { ...emptyDraft(), from: [this.active?.id ?? ""], visibility: this.defaults.visibility, language: this.defaults.language };
  }

  /** File › Open Link… (⌘O). */
  macOpenLink() {
    this.ui.host = "feditap";
    this.ui.mac.menu = "";
    this.ui.app.tab = "open";
    this.ui.app.main = "open";
  }

  /** Mac Services › Open in FediTap: the selected link opens in the app. @param {string} id */
  openLinkInApp(id) {
    this.ui.system = null;
    this.ui.host = "feditap";
    this.ui.app.tab = "open";
    this.ui.app.main = "open";
    this.ui.app.openTarget = id;
    this.ui.shareTarget = id;
    this.loadShared();
  }

  /** Mac Services: selected text from the page becomes a post. */
  openWriteSelection() {
    this.ui.system = null;
    this.ui.share = "ext";
    this.ui.shareTarget = "article";
    this.ui.selection = true;
    this.openWrite("ext");
  }

  /** The signed-out extension sends the person to the app, which opens on the same link. */
  openAppToConnect() {
    this.ui.app.openTarget = this.ui.shareTarget;
    this.ui.app.onboarding = this.accounts.length ? null : "welcome";
    this.ui.app.tab = this.accounts.length ? "settings" : "open";
    this.ui.app.route = this.accounts.length ? "accounts" : null;
    this.closeShare();
    this.ui.host = "feditap";
  }

  /** Photos shared into the extension: up to four images become a post. */
  openPhotos(ids = this.ui.photosSelected) {
    this.ui.extView = "photos";
    const d = { ...emptyDraft(), from: [this.active?.id ?? ""], mode: /** @type {const} */ ("photos"), visibility: this.defaults.visibility, language: this.defaults.language };
    d.images = ids.slice(0, 4).map((i) => ({ id: uid(), hue: (i * 47 + 20) % 360, scene: ["hills", "sea", "city", "food", "sky"][i % 5], alt: "" }));
    if (ids.length > 4) d.imageNotice = `FediTap takes up to 4 images. The first 4 of ${ids.length} are attached.`;
    this.extDraft = d;
  }

  // ---- the composer's From row --------------------------------------------------------------

  /** @param {ReturnType<typeof emptyDraft>} draft */
  fromIds(draft) {
    const ids = draft.from.filter((id) => this.here.some((a) => a.id === id));
    return ids.length ? ids : this.active ? [this.active.id] : [];
  }

  /** @param {ReturnType<typeof emptyDraft>} draft */
  fromAccounts(draft) {
    return this.fromIds(draft).map((id) => /** @type {import('./fixtures.js').Account} */ (this.account(id)));
  }

  /** Add or remove an account from the From row; at least one stays. @param {ReturnType<typeof emptyDraft>} draft @param {string} id */
  toggleFrom(draft, id) {
    const cur = this.fromIds(draft);
    draft.from = cur.includes(id) ? (cur.length > 1 ? cur.filter((x) => x !== id) : cur) : [...cur, id];
    const vis = this.visibilityOptions(draft);
    if (!vis.some((v) => v.id === draft.visibility)) draft.visibility = vis[0]?.id ?? "public";
  }

  /** The smallest character limit among the chosen accounts, and the server that sets it. @param {ReturnType<typeof emptyDraft>} draft */
  strictLimit(draft) {
    const list = this.fromAccounts(draft);
    // Each server counts its own way (see countFor); the strictest is the one with the least room left.
    const worst = list.reduce((a, b) => (b.caps.limit - this.countFor(draft, b) < a.caps.limit - this.countFor(draft, a) ? b : a), list[0]);
    return { limit: worst?.caps.limit ?? 500, used: worst ? this.countFor(draft, worst) : draft.text.length, server: worst ? (worst.serverKind === "Mastodon" ? worst.server : worst.serverKind) : "", several: list.length > 1 };
  }

  /**
   * Characters the post uses on one account's server. Mastodon-API servers count a link as 23 characters and a
   * mention as the user name only; elsewhere every character counts. The quote (in quotation marks) and the link
   * the post will end with are counted too.
   * @param {ReturnType<typeof emptyDraft>} draft @param {import('./fixtures.js').Account} acct
   */
  countFor(draft, acct) {
    const n = acct.caps.counting === "graphemes" ? graphemes : (/** @type {string} */ x) => x.length;
    const quote = draft.quote ? n(draft.quote) + 4 : 0;
    const link = draft.mode === "link" && draft.link ? 1 + (acct.caps.counting === "mastodon" ? 23 : draft.link.length) : 0;
    let text = draft.text;
    if (acct.caps.counting === "mastodon") text = text.replace(/https?:\/\/\S+/g, "x".repeat(23)).replace(/(^|\s)@([\w.-]+)@[\w.-]+/g, "$1@$2");
    return n(text) + quote + link;
  }

  /** What a chosen account can't do, said under the From row. @param {ReturnType<typeof emptyDraft>} draft */
  gaps(draft) {
    const out = /** @type {{ accountId: string, text: string }[]} */ ([]);
    for (const a of this.fromAccounts(draft)) {
      if (draft.images.length && !a.caps.images && this.fromIds(draft).length > 1) out.push({ accountId: a.id, text: `Images won’t be sent to ${a.server}.` });
      if (a.caps.visibilities.length === 1) out.push({ accountId: a.id, text: `${a.serverKind} posts are always public${this.fromIds(draft).length > 1 ? ", so this post is public everywhere" : ""}.` });
    }
    return out;
  }

  /** Visibility options every chosen account supports. @param {ReturnType<typeof emptyDraft>} draft */
  visibilityOptions(draft) {
    const list = this.fromAccounts(draft);
    return VISIBILITIES.filter((v) => list.every((a) => a.caps.visibilities.includes(v.id)));
  }

  /** @param {import('./fixtures.js').Account} acct @param {ReturnType<typeof emptyDraft>} draft */
  deliver(acct, draft) {
    if (this.ended.includes(acct.id)) return { state: /** @type {const} */ ("failed"), message: "Signed out. Sign in again to send." };
    if (this.network === "offline") return { state: /** @type {const} */ ("failed"), message: "No internet connection." };
    if (this.network === "refused" || this.down.includes(acct.server)) return { state: /** @type {const} */ ("failed"), message: `${acct.server} didn’t answer.` };
    if (draft.images.length && !acct.caps.images) return { state: /** @type {const} */ ("posted"), message: "", note: "Posted without images" };
    return { state: /** @type {const} */ ("posted"), message: "" };
  }

  /**
   * Post from the chosen accounts. One account: the card's status line (or an error that keeps the draft). Several: a
   * per-account result list; a partial failure keeps the draft for the failed accounts only.
   * @param {ReturnType<typeof emptyDraft>} draft @param {'ext'|'app'} where
   */
  send(draft, where) {
    if (draft.sending) return;
    const accts = this.fromAccounts(draft);
    if (!accts.length) return;
    draft.error = null;
    draft.sending = true;
    const several = accts.length > 1;
    if (several) draft.results = accts.map((a) => ({ accountId: a.id, state: "sending" }));
    later(
      () => {
        draft.sending = false;
        const outcomes = accts.map((a) => ({ a, r: this.deliver(a, draft) }));
        if (!several) {
          const { a, r } = outcomes[0];
          if (r.state === "failed") {
            draft.error = { title: r.message.startsWith("Signed out") ? "Signed out." : "Couldn’t send.", message: `${r.message} Your post is kept.` };
            return;
          }
          this.recordPosted(a, draft);
          this.noteUsed(a.id);
          this.ui.status = draft.mode === "reply" ? { id: uid(), text: "Reply Sent", accountId: a.id, view: true } : { id: uid(), text: `Posted as ${this.full(a)}.` };
          this.afterSend(draft, where);
          return;
        }
        draft.results = outcomes.map(({ a, r }) => ({ accountId: a.id, state: r.state, message: r.message, note: r.note }));
        for (const { a, r } of outcomes) if (r.state === "posted") this.recordPosted(a, draft);
      },
      this.network === "slow" ? timing.slow : timing.normal,
    );
  }

  /** Retry one failed account in a multi-account result. @param {ReturnType<typeof emptyDraft>} draft @param {string} accountId */
  retry(draft, accountId) {
    const a = this.account(accountId);
    const row = draft.results?.find((r) => r.accountId === accountId);
    if (!a || !row) return;
    row.state = "sending";
    later(() => {
      const r = this.deliver(a, draft);
      row.state = r.state;
      row.message = r.message;
      row.note = r.note;
      if (r.state === "posted") this.recordPosted(a, draft);
    }, timing.normal);
  }

  /** Done on the result list: failed accounts keep the draft, posted ones leave it. @param {ReturnType<typeof emptyDraft>} draft @param {'ext'|'app'} where */
  finishResults(draft, where) {
    const failed = (draft.results ?? []).filter((r) => r.state === "failed").map((r) => r.accountId);
    if (failed.length) {
      draft.from = failed;
      draft.results = null;
      this.saveDraft(draft);
      this.ui.status = { id: uid(), text: `Draft kept for ${failed.map((id) => this.account(id)?.server).join(", ")}.` };
    }
    this.afterSend(draft, where, failed.length > 0);
  }

  /** @param {ReturnType<typeof emptyDraft>} draft @param {'ext'|'app'} where */
  afterSend(draft, where, keep = false) {
    if (where === "ext") {
      this.ui.extView = "target";
      this.ui.share = "ext";
    } else {
      this.ui.app.sheet = null;
      if (!keep) Object.assign(draft, emptyDraft(), { visibility: this.defaults.visibility, language: this.defaults.language });
    }
  }

  /** @param {import('./fixtures.js').Account} acct @param {ReturnType<typeof emptyDraft>} draft */
  recordPosted(acct, draft) {
    this.outbox.unshift({ id: uid(), text: draft.text.replace(/\s+/g, " ").trim().slice(0, 80) || "Post with images", accountId: acct.id, time: "now" });
  }

  /** Close the Share card; while a post is sending, ask first (it would be lost). */
  requestClose() {
    if (this.ui.share === "ext" && (this.extDraft.sending || this.extDraft.results?.some((r) => r.state === "sending"))) this.ui.closeEarly = true;
    else this.closeShare();
  }

  /** Closed early: the post goes to the shared outbox; the app finishes it on next launch. */
  commitCloseEarly() {
    const acct = this.active;
    this.outbox.unshift({ id: uid(), text: this.extDraft.text.slice(0, 80) || "Post", accountId: acct?.id ?? "", time: "waiting", pending: true });
    this.ui.closeEarly = false;
    this.ui.discard = false;
    this.extDraft = emptyDraft();
    this.closeShare();
  }

  /** The app finishes an outbox post when the person presses Finish. @param {string} id */
  finishPending(id) {
    const o = this.outbox.find((x) => x.id === id);
    if (!o) return;
    o.time = "now";
    o.pending = false;
    this.ui.status = { id: uid(), text: `Posted as ${this.full(this.account(o.accountId) ?? null)}.` };
  }

  /** "Open in FediTap": the app opens on the item. @param {string} targetId */
  openInApp(targetId) {
    this.closeShare();
    this.ui.host = "feditap";
    this.ui.app.tab = "open";
    this.ui.app.openTarget = targetId;
    this.ui.shareTarget = targetId;
  }

  /** How FediTap found the Fediverse object for a target (the Safari extension and the Share card explain it). @param {string} targetId */
  resolution(targetId) {
    return TARGETS[targetId]?.resolution ?? "none";
  }

  /**
   * The words under a card: which way the post was found. Passive detection never asks the person's server;
   * "Found through <server>" also tells them their server was asked. @param {string} targetId
   */
  sourceLine(targetId) {
    const r = this.resolution(targetId);
    if (r === "found-on-page") return "Found on this page";
    if (r === "from-link") return "Read from the link";
    if (r === "found-via-server") return `Found through ${this.active?.server ?? "your server"}`;
    return "";
  }

  saveDraft(draft = this.appDraft) {
    if (!draft.text.trim() && !draft.images.length) return;
    this.drafts.unshift({ ...structuredClone($state.snapshot(draft)), id: uid(), updated: "just now" });
  }

  /** @param {string} id */
  openDraft(id) {
    const d = this.drafts.find((x) => x.id === id);
    if (!d) return;
    this.appDraft = { ...structuredClone($state.snapshot(d)) };
    this.drafts = this.drafts.filter((x) => x.id !== id);
    this.ui.app.sheet = "compose";
  }

  /** Cancel on a composer: asks first when there is text or an image to lose. @param {ReturnType<typeof emptyDraft>} draft @param {() => void} close */
  cancelCompose(draft, close) {
    if (draft.text.trim() || draft.images.length) this.ui.discard = true;
    else close();
  }

  // ---- accounts ---------------------------------------------------------------------------------

  /**
   * What the Connect field means. `@you@server` or a server is a Fediverse server; a handle (`you.bsky.social`,
   * `mira.pds.example`) or a `did:` is an atproto account, signed in at its PDS; a bare name that is a known server
   * is tried as a server first and as a handle after, as on the web.
   * @param {string} input
   */
  parseConnect(input) {
    const raw = input.trim().toLowerCase();
    const bare = raw.replace(/^@?[^@\s]*@/, "").replace(/^@/, "").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    const pds = (/** @type {string} */ h) => (h.endsWith(".bsky.social") ? "bsky.social" : "pds.example");
    if (raw.startsWith("did:")) return { network: /** @type {const} */ ("atproto"), host: "pds.example", bare: raw, handle: BLUESKY.handle };
    if (/^@?[^@\s]+@[^@\s]+$/.test(raw)) return { network: /** @type {const} */ ("fediverse"), host: bare, bare, handle: "" };
    if (/\.(bsky\.social|pds\.example)$/.test(bare) && bare.split(".").length > 2 && !SERVERS.some((s) => s.host === bare))
      return { network: /** @type {const} */ ("atproto"), host: pds(bare), bare, handle: bare };
    const net = SERVERS.find((s) => s.host === bare)?.software === "Bluesky" || bare === "bsky.social" ? "atproto" : "fediverse";
    return { network: /** @type {'fediverse'|'atproto'} */ (net), host: bare, bare, handle: "" };
  }

  /** Start sign-in for a server, a handle or a DID (new account) or an existing iCloud account on this device. */
  beginConnect(host, accountId = "") {
    const p = this.parseConnect(host);
    const bare = p.bare;
    this.ui.connectError = null;
    if (!bare) return;
    if (this.network === "offline") {
      this.ui.connectError = { kind: "offline", host: bare };
      return;
    }
    if (UNSUPPORTED_SERVERS.includes(bare)) return; // said as a footer while typing (Connect), nothing to continue with
    if (!bare.startsWith("did:") && (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(bare) || bare.endsWith(".invalid"))) {
      this.ui.connectError = { kind: "notfound", host: bare };
      return;
    }
    const known = accountId || this.accounts.find((a) => (p.handle ? a.handle === p.handle : a.server === bare && a.network === p.network))?.id || "";
    const service = p.network === "atproto" ? "Bluesky" : (SERVERS.find((s) => s.host === p.host)?.software ?? "Mastodon");
    this.ui.auth = { stage: "alert", host: p.host, accountId: known, network: p.network, handle: p.handle, service };
    this.ui.app.sheet = null;
  }

  authContinue() {
    if (this.ui.auth) this.ui.auth.stage = "browser";
  }

  authCancel() {
    this.ui.auth = null;
    this.ui.connectError = { kind: "denied", host: "" };
  }

  /** The person approves on the server's consent page. */
  authApprove() {
    const a = this.ui.auth;
    if (!a) return;
    a.stage = "finishing";
    later(() => {
      let id = a.accountId;
      if (!id) {
        id = `acct${uid()}`;
        const known = this.accounts.find((x) => x.server === a.host);
        this.accounts.push(
          a.network === "atproto"
            ? { ...structuredClone(BLUESKY), id, handle: a.handle || BLUESKY.handle, acct: `@${a.handle || BLUESKY.handle}`, server: a.host }
            : {
                id,
                handle: "mira",
                server: a.host,
                name: "Mira Okafor",
                network: "fediverse",
                serverKind: known?.serverKind ?? "Mastodon",
                hue: 300,
                caps: { actions: ["like", "repost", "bookmark", "reply", "follow"], images: true, visibilities: ["public", "unlisted", "followers", "direct"], limit: 500, counting: "mastodon" },
              },
        );
      }
      if (!this.connected[this.device].includes(id)) this.connected[this.device].push(id);
      this.ended = this.ended.filter((x) => x !== id);
      this.activeId = id;
      this.ui.auth = null;
      const p = this.pending;
      this.ui.problem = null;
      if (p && p.accountId === id) {
        // Never sent automatically: the app opens the same link with the action ready to press.
        this.readyAction = p;
        this.pending = null;
        this.ui.app.openTarget = p.targetId;
        this.ui.shareTarget = p.targetId;
        this.ui.host = "feditap";
        this.ui.app.tab = "open";
      }
      if (this.ui.app.onboarding === "welcome") this.ui.app.onboarding = "enable";
    }, timing.normal);
  }

  /** @param {string} id */
  removeAccount(id) {
    this.accounts = this.accounts.filter((a) => a.id !== id);
    for (const d of /** @type {DeviceId[]} */ (["iphone", "ipad", "mac"])) this.connected[d] = this.connected[d].filter((x) => x !== id);
    if (this.activeId === id) this.activeId = this.here[0]?.id ?? "";
    this.ui.app.sheet = null;
    this.ui.app.removeId = null;
    if (this.ui.app.route === "account") {
      this.ui.app.route = "accounts";
      this.ui.app.accountId = null;
    }
  }

  /** View Reply on a card's "Reply Sent": opens the reply in the FediTap app (Recent lists it). */
  viewReply() {
    this.ui.status = null;
    this.closeShare();
    this.ui.host = "feditap";
    this.ui.app.tab = "recent";
  }

  /** Try Again on a failed action's status line. */
  retryStatus() {
    const r = this.ui.status?.retry;
    if (!r) return;
    this.ui.status = null;
    this.act(r.kind, r.targetId, r.accountId);
  }

  /** Simulate the server revoking this device's token. */
  endSession(id = this.active?.id ?? "") {
    if (id && !this.ended.includes(id)) this.ended.push(id);
  }

  get visibilityLabel() {
    return (/** @type {string} */ id) => VISIBILITIES.find((v) => v.id === id)?.label ?? id;
  }

  get languageLabel() {
    return (/** @type {string} */ id) => LANGUAGES.find((v) => v.id === id)?.label ?? id;
  }
}

/** The words for the caption under the actions. @param {ActionKind} kind @param {'no'|'requested'|'yes'} follow */
export function doneText(kind, follow, off = false) {
  if (kind === "like") return off ? "Like removed" : "Liked";
  if (kind === "repost") return off ? "Repost removed" : "Reposted";
  if (kind === "bookmark") return off ? "Bookmark removed" : "Bookmarked";
  return off ? "Unfollowed" : follow === "requested" ? "Requested to follow" : "Following";
}

/** The verb of a failed action, for "Couldn't Like". @param {ActionKind} kind */
export function failVerb(kind, off = false) {
  if (kind === "like") return off ? "Unlike" : "Like";
  if (kind === "repost") return off ? "Undo Repost" : "Repost";
  if (kind === "bookmark") return off ? "Remove Bookmark" : "Bookmark";
  return off ? "Unfollow" : "Follow";
}

/** @param {string} targetId */
function targetServer(targetId) {
  return TARGETS[targetId]?.author?.server ?? "The server";
}

/** @param {string} targetId */
function labelFor(targetId) {
  const a = TARGETS[targetId]?.author;
  return a ? `@${a.handle}’s ${TARGETS[targetId].kind === "profile" ? "profile" : "post"}` : "a post";
}
