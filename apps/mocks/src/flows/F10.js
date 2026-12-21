import { inApp, inExtension } from "./helpers.js";

/** @param {import('../model/world.svelte.js').World} w */
function ended(w) {
  w.endSession("mira");
  w.pending = { kind: "like", targetId: "post", accountId: "mira" };
}

/** @type {import('./index.js').Flow} */
export default {
  id: "F10",
  title: "Session ended",
  group: "Accounts",
  devices: ["iphone", "ipad", "mac"],
  summary: "A revoked token shows in that account’s card only: connect in FediTap, the action is ready, never sent on its own.",
  base() {},
  steps: [
    {
      id: "extension",
      title: "In the Share card",
      set: (w) => {
        ended(w);
        inExtension(w, "post");
      },
      next: "Tap Connect in FediTap in the card",
      advanceWhen: (w) => w.ui.host === "feditap",
      notes: [
        "UX: The account’s own card ends in one card notice, “Your session ended.” with a Connect in FediTap action (red symbol: the person has to act), and its avatar carries a badge; the post stays visible above it (nothing about the link was lost) and your other accounts’ cards keep working (F8). No half-sent state: what you started is kept.",
        "UX: The only way forward is in the app: connecting never happens in an extension.",
        "SwiftUI: `FediTapKit` returns `.sessionEnded(account)`; the extension writes `{url, action}` to the app group, then offers the open-app path (F3 notes).",
      ],
    },
    {
      id: "alert",
      title: "System sign-in alert",
      set: (w) => {
        ended(w);
        w.ui.host = "feditap";
        w.ui.app.openTarget = "post";
        w.ui.shareTarget = "post";
        w.ui.app.tab = "open";
        w.ui.auth = { stage: "alert", host: "social.example", accountId: "mira" };
      },
      next: "Tap Continue",
      advanceWhen: (w) => w.ui.auth?.stage === "browser",
      notes: ["UX: Same system alert; the account is known so it goes straight to its server."],
    },
    {
      id: "consent",
      title: "Approve on the server",
      set: (w) => {
        ended(w);
        w.ui.host = "feditap";
        w.ui.app.openTarget = "post";
        w.ui.shareTarget = "post";
        w.ui.app.tab = "open";
        w.ui.auth = { stage: "browser", host: "social.example", accountId: "mira" };
      },
      next: "Tap Authorize",
      advanceWhen: (w) => !w.ui.auth,
      notes: ["UX: The new token replaces the revoked one in the Keychain, shared by app and extension."],
    },
    {
      id: "ready",
      title: "The same post, action ready",
      set: (w) => {
        w.ui.host = "feditap";
        w.ui.app.tab = "open";
        w.ui.app.openTarget = "post";
        w.ui.shareTarget = "post";
        w.readyAction = { kind: "like", targetId: "post", accountId: "mira" };
      },
      next: "Tap Like",
      advanceWhen: (w) => w.reaction("post").liked,
      notes: [
        "UX: The app opens the same link; in the account’s card the Like you started is outlined and the card says “Ready to like. Nothing is sent until you press it.” It is never sent automatically: the person confirms with a tap.",
        "Risk: Auto-sending after a reconnect would surprise people minutes later; a tap costs one second.",
      ],
    },
    {
      id: "app-row",
      title: "In the app",
      set: (w) => {
        w.endSession("mira");
        inApp(w, "accounts");
        w.ui.app.route = "account";
        w.ui.app.accountId = "mira";
      },
      next: "Tap Reconnect…",
      advanceWhen: (w) => !!w.ui.auth,
      notes: [
        "UX: In Settings › Accounts the row says “Session ended” (and the avatar carries a badge, as in its action card); its page has Reconnect…, which keeps the action you started.",
        "UX: Other accounts keep working, and their cards under a post show no sign of it.",
        "SwiftUI: `.badge(…)` on the Settings tab item and the Accounts row when any session has ended.",
      ],
    },
  ],
};
