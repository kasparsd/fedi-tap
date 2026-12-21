import { done, inApp, inExtension } from "./helpers.js";

/** @param {import('../model/world.svelte.js').World} w */
function appOnLink(w) {
  w.ui.shareTarget = "post";
  w.ui.app.openTarget = "post";
  w.ui.host = "feditap";
  w.ui.app.onboarding = "welcome";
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
      next: "Tap Connect an Account",
      advanceWhen: (w) => w.ui.host === "feditap",
      notes: [
        "UX: The public post is shown first (fetched from its own server, no token), with the actions disabled and one row, Connect an Account: HIG “delay sign-in for as long as possible”. Nothing is lost; the link is kept. The cost is one anonymous request to the post’s server (O8).",
        "Risk: Extensions can’t present `ASWebAuthenticationSession` reliably, so connecting always happens in the app.",
        "Q: To verify on device: can the extension open the containing app on iOS 26? There is no supported API (`extensionContext.open` works for Today widgets only). If it can’t, the row degrades to footnote text, “Open FediTap from your Home Screen”, and the link is kept in the shared container. The Mac can open the app (`NSWorkspace`). If `ASWebAuthenticationSession` works in the extension on iOS 26 and macOS 26, the row connects in place and this detour disappears (O7).",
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
        "UX: The standard back button (a chevron, edge swipe in SwiftUI) leaves the link; Recent is its own tab.",
        "SwiftUI: `TargetView` is the same SwiftUI view in the app and the extension (shared `FediTapUI` target). The Open tab keeps the account menu in its toolbar.",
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
      notes: ["UX: The same caption as in the extension under the actions (“Liked as @mira@social.example”), the filled symbol, a haptic and a VoiceOver announcement. Pressing Liked again unlikes."],
    },
  ],
};
