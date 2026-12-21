import { done, inApp, inExtension } from "./helpers.js";

/** @param {import('../model/world.svelte.js').World} w */
function appOnLink(w) {
  w.ui.shareTarget = "post";
  w.ui.app.openTarget = "post";
  w.ui.host = "feditap";
  w.ui.app.onboarding = "connect";
}

/** @param {import('../model/world.svelte.js').World} w */
function connected(w) {
  w.accounts = [structuredClone(w.account("mira") ?? w.accounts[0])].filter(Boolean);
  w.signInOnDevice(["mira"]);
  inApp(w, "open");
  w.ui.app.openTarget = "post";
  w.ui.shareTarget = "post";
}

/** @type {import('./index.js').Flow} */
export default {
  id: "F3",
  title: "Share before connecting",
  group: "Share sheet",
  devices: ["iphone", "mac"],
  summary: "The extension keeps the link, sends you to the app, sign-in, back to the same post.",
  base(w) {
    w.signOutEverywhere();
    w.accounts = [];
  },
  steps: [
    {
      id: "extension",
      title: "Signed out in the extension",
      set: (w) => inExtension(w, "post"),
      next: "Tap Connect in FediTap",
      advanceWhen: (w) => w.ui.host === "feditap",
      notes: [
        "UX: The link is shown and kept, so nothing is lost. One button, one next step.",
        "Risk: Extensions can’t present `ASWebAuthenticationSession` reliably, so connecting always happens in the app.",
        "Q: To verify on device: can the extension open the containing app on iOS 26? There is no supported API (`extensionContext.open` works for Today widgets only). If it can’t, the button becomes a hint, “Open FediTap from your Home Screen”, and the link is kept in the shared container. The Mac can open the app (`NSWorkspace`).",
        "SwiftUI: the link is written to the app group (`UserDefaults(suiteName:)`) before anything else; the button calls the best available open-URL path.",
      ],
    },
    {
      id: "app-connect",
      title: "The app opens on Connect",
      set: (w) => appOnLink(w),
      next: "Enter your server and tap Continue",
      advanceWhen: (w) => !!w.ui.auth,
      notes: [
        "UX: Skips the welcome page: the person already knows what FediTap is; they came to react to a post.",
        "SwiftUI: the app reads the pending URL from the app group on launch and on `onOpenURL`.",
      ],
    },
    {
      id: "alert",
      title: "System sign-in alert",
      set: (w) => {
        appOnLink(w);
        w.ui.auth = { stage: "alert", host: "social.example", accountId: "" };
      },
      next: "Tap Continue",
      advanceWhen: (w) => w.ui.auth?.stage === "browser",
      notes: ["UX: Same as first launch (F1); the flow is deliberately one path."],
    },
    {
      id: "consent",
      title: "Approve on the server",
      set: (w) => {
        appOnLink(w);
        w.ui.auth = { stage: "browser", host: "social.example", accountId: "" };
      },
      next: "Tap Authorize",
      advanceWhen: (w) => w.ui.app.onboarding === "enable",
      notes: ["UX: Safari’s existing sign-in makes this one tap."],
    },
    {
      id: "same-link",
      title: "Back on the same post",
      set: (w) => connected(w),
      next: "Tap Like",
      advanceWhen: (w) => w.reaction("post").liked,
      notes: [
        "UX: After sign-in the app opens the link that was shared, with the same card and actions as the extension. The Share-sheet setup page is skipped here.",
        "UX: Back (top left) leaves the link; the Open tab shows Recent.",
        "SwiftUI: `TargetView` is the same SwiftUI view in the app and the extension (shared `FediTapUI` target).",
      ],
    },
    {
      id: "liked",
      title: "Liked in the app",
      set: (w) => {
        connected(w);
        done(w, "like", "post");
      },
      next: "From now on, Share works in one step (F2)",
      notes: ["UX: The app’s status sits above the tab bar; same wording as the extension."],
    },
  ],
};
