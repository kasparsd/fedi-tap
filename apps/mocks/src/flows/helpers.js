// Small state builders shared by flows. A step's `set` must produce its state from scratch (the gallery
// resets the World first), so these keep each step to a few readable lines.

/** @typedef {import('../model/world.svelte.js').World} World */

/** Everybody the account list knows is signed in on this device. @param {World} w @param {string[]} [ids] */
export function signedIn(w, ids = ["mira"]) {
  w.signInOnDevice(ids);
}

/** The person is looking at a page in Safari. @param {World} w @param {string} target */
export function inSafari(w, target) {
  w.ui.host = "safari";
  w.ui.hostTarget = target;
  w.ui.shareTarget = target;
}

/** The extension is open on a target, already loaded (an article goes straight to the composer). @param {World} w @param {string} target */
export function inExtension(w, target) {
  w.openShare(target, "ext");
  if (target === "article") w.openWrite();
}

/**
 * The FediTap app is in front on a tab. `accounts` is Settings with the Accounts screen pushed (on the Mac, the Settings
 * window's Accounts pane); `post` is the Open tab with the New Post sheet up.
 * @param {World} w @param {'open'|'recent'|'settings'|'accounts'|'post'} [tab]
 */
export function inApp(w, tab = "open") {
  w.ui.host = "feditap";
  if (tab === "accounts") {
    w.ui.app.tab = "settings";
    w.ui.app.route = "accounts";
  } else if (tab === "post") {
    w.ui.app.tab = "open";
    w.ui.app.sheet = "compose";
  } else {
    w.ui.app.tab = tab;
  }
}

/** A completed action, as if the person had pressed and the server answered (the caption under the actions says so). @param {World} w @param {'like'|'repost'|'bookmark'|'follow'} kind @param {string} target */
export function done(w, kind, target, accountId = w.active?.id ?? "mira") {
  w.applyAction(kind, target, accountId);
  const text = { like: "Liked", repost: "Reposted", bookmark: "Bookmarked", follow: w.target(target)?.author?.locked ? "Follow requested" : "Following" }[kind];
  w.ui.status = { id: `t-${kind}`, text: `${text} as ${w.full(w.account(accountId) ?? null)}` };
}
