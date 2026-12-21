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
  summary: "A revoked token in the extension and in the app: connect in FediTap, the action is ready, never sent on its own.",
  base() {},
  steps: [
    {
      id: "extension",
      title: "In the Share card",
      set: (w) => {
        ended(w);
        inExtension(w, "post");
        w.ui.problem = { kind: "ended" };
      },
      next: "Tap Connect in FediTap",
      advanceWhen: (w) => w.ui.host === "feditap",
      notes: [
        "UX: The tap on Like found the token revoked. The card keeps the link and the pending action (Like) and says so; no half-sent state.",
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
        "UX: The app opens the same link with the Like you started highlighted as “Ready”. It is never sent automatically: the person confirms with a tap.",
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
        "UX: In Settings › Accounts the row says “Session ended” (and the avatar carries a badge, also in the Share card’s account menu); its page has Reconnect…, which keeps the action you started.",
        "UX: Other accounts keep working.",
        "SwiftUI: `.badge(…)` on the Settings tab item and the Accounts row when any session has ended.",
      ],
    },
  ],
};
