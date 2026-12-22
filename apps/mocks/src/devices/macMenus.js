// The menu bar's menus for the app in front. Plain data: `shortcut` strings are what macOS shows. FediTap's
// menus are the spec for SwiftUI `.commands { CommandGroup / CommandMenu }`; Safari's and Photos' are the system's
// own, shown so flows that start in them read right (File › Share › FediTap, Services).

/** @typedef {import('../kit/MenuPanel.svelte').MenuItem} MenuItem */
/** @typedef {import('../model/world.svelte.js').World} World */

const edit = /** @type {MenuItem[]} */ ([
  { label: "Undo", shortcut: "⌘Z", disabled: true },
  { label: "Redo", shortcut: "⇧⌘Z", disabled: true },
  { divider: true },
  { label: "Cut", shortcut: "⌘X" },
  { label: "Copy", shortcut: "⌘C" },
  { label: "Paste", shortcut: "⌘V" },
  { label: "Select All", shortcut: "⌘A" },
]);

/** The Share submenu of Safari's File menu (the same entries as the toolbar's Share menu). @param {World} w */
export function shareItems(w) {
  return /** @type {MenuItem[]} */ ([
    { label: "Mail" },
    { label: "Messages" },
    { label: "Notes" },
    { label: "Reminders" },
    { label: "FediTap", hot: true, onselect: () => w.chooseFediTapInShare() },
    { divider: true },
    { label: "Edit Extensions…" },
  ]);
}

/** @param {World} w */
export function frontApp(w) {
  return w.ui.host === "feditap" ? "FediTap" : w.ui.host === "photos" ? "Photos" : "Safari";
}

/**
 * @param {World} w
 * @returns {{ id: string, label: string, items: MenuItem[] }[]}
 */
export function menusFor(w) {
  const app = frontApp(w);
  const m = w.ui.mac;
  if (app === "FediTap") {
    return [
      {
        id: "app",
        label: "FediTap",
        items: [
          { label: "About FediTap" },
          { divider: true },
          { label: "Settings…", shortcut: "⌘,", onselect: () => w.macSettings("general") },
          { divider: true },
          { label: "Services", sub: [{ label: "No Services Apply", disabled: true }] },
          { divider: true },
          { label: "Hide FediTap", shortcut: "⌘H" },
          { label: "Hide Others", shortcut: "⌥⌘H" },
          { divider: true },
          { label: "Quit FediTap", shortcut: "⌘Q" },
        ],
      },
      {
        id: "file",
        label: "File",
        items: [
          { label: "New Post", shortcut: "⌘N", onselect: () => w.newPost() },
          { label: "Open Link…", shortcut: "⌘O", onselect: () => w.macOpenLink() },
          { divider: true },
          { label: "Post", shortcut: "⌘↩", disabled: !(w.ui.app.sheet === "compose" && w.appDraft.text.trim()), onselect: () => w.send(w.appDraft, "app") },
          { label: "Save Draft", shortcut: "⌘S", disabled: !(w.ui.app.sheet === "compose" && w.appDraft.text.trim()), onselect: () => w.saveDraft(w.appDraft) },
          { divider: true },
          { label: "Close Window", shortcut: "⌘W" },
        ],
      },
      { id: "edit", label: "Edit", items: edit },
      {
        id: "post",
        label: "Post",
        items: (() => {
          const id = w.ui.app.openTarget ?? "";
          const t = id ? w.target(id) : null;
          // The shortcuts act on the focused account card (the top one, the most recently used account, until another is focused).
          const f = w.focused;
          const post = t?.kind === "post" && !!f && w.resolvable(id, f);
          const on = (/** @type {any} */ k) => !!id && !!f && w.isOn(k, id, f.id);
          return [
            { label: on("like") ? "Remove Like" : "Like", shortcut: "⌘L", disabled: !post || !w.can(f, "like"), onselect: () => w.act("like", id, f?.id) },
            { label: on("repost") ? "Remove Repost" : "Repost", shortcut: "⇧⌘R", disabled: !post || !w.can(f, "repost"), onselect: () => w.act("repost", id, f?.id) },
            { label: on("bookmark") ? "Remove Bookmark" : "Bookmark", shortcut: "⌘B", disabled: !post || !w.can(f, "bookmark"), onselect: () => w.act("bookmark", id, f?.id) },
            { label: on("follow") ? "Unfollow" : "Follow", shortcut: "⇧⌘F", disabled: !t?.author || !f || !w.resolvable(id, f) || !w.can(f, "follow"), onselect: () => w.act("follow", id, f?.id) },
            { divider: true },
            { label: "Reply…", shortcut: "⌘R", disabled: !post || !w.can(f, "reply"), onselect: () => w.openReply("app", f?.id) },
          ];
        })(),
      },
      {
        id: "account",
        label: "Account",
        items: [
          // Focuses that account's card: the Post menu's shortcuts then act as it.
          ...w.cardAccounts.map((a, i) => ({ label: `${a.name}  ${w.full(a)}`, shortcut: `⌘${i + 1}`, checked: a.id === w.focused?.id, onselect: () => w.focusCard(a.id) })),
          { divider: true },
          { label: "Add Account…", onselect: () => w.macSettings("accounts") },
        ],
      },
      {
        id: "view",
        label: "View",
        items: [
          { label: "Show Sidebar", shortcut: "⌃⌘S", checked: true },
          { divider: true },
          { label: "Enter Full Screen", shortcut: "⌃⌘F" },
        ],
      },
      {
        id: "window",
        label: "Window",
        items: [{ label: "Minimize", shortcut: "⌘M" }, { label: "Zoom" }, { divider: true }, { label: "Bring All to Front" }],
      },
      { id: "help", label: "Help", items: [{ label: "FediTap Help" }, { label: "Open the free web app" }, { label: "Source code on GitHub" }] },
    ];
  }
  if (app === "Photos") {
    return ["File", "Edit", "Image", "View", "Window", "Help"].map((l) => ({ id: l.toLowerCase(), label: l, items: edit }));
  }
  return [
    {
      id: "app",
      label: "Safari",
      items: [
        { label: "About Safari" },
        { divider: true },
        { label: "Settings…", shortcut: "⌘," },
        { label: "Safari Extensions…" },
        { divider: true },
        { label: "Services", sub: [{ label: "Look Up", disabled: true }, { label: "Open in FediTap", disabled: !w.ui.selection }, { label: "New Post with FediTap", disabled: !w.ui.selection }] },
        { divider: true },
        { label: "Hide Safari", shortcut: "⌘H" },
        { label: "Quit Safari", shortcut: "⌘Q" },
      ],
    },
    {
      id: "file",
      label: "File",
      items: [
        { label: "New Window", shortcut: "⌘N" },
        { label: "New Tab", shortcut: "⌘T" },
        { label: "Open Location…", shortcut: "⌘L" },
        { divider: true },
        { label: "Close Tab", shortcut: "⌘W" },
        { divider: true },
        { label: "Share", sub: shareItems(w).map((i) => i), open: m.sub === "share" },
        { divider: true },
        { label: "Print…", shortcut: "⌘P" },
      ],
    },
    { id: "edit", label: "Edit", items: edit },
    { id: "view", label: "View", items: [{ label: "Show Sidebar", shortcut: "⌃⌘S" }, { label: "Show Reader", shortcut: "⇧⌘R" }, { label: "Enter Full Screen", shortcut: "⌃⌘F" }] },
    { id: "history", label: "History", items: [{ label: "Show All History", shortcut: "⌘Y" }] },
    { id: "bookmarks", label: "Bookmarks", items: [{ label: "Add Bookmark…", shortcut: "⌘D" }] },
    { id: "window", label: "Window", items: [{ label: "Minimize", shortcut: "⌘M" }, { label: "Zoom" }] },
    { id: "help", label: "Help", items: [{ label: "Safari Help" }] },
  ];
}
