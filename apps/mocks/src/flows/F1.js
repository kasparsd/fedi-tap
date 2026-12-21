import { inApp, signedIn } from "./helpers.js";

/** @type {import('./index.js').Flow} */
export default {
  id: "F1",
  title: "First launch",
  group: "App",
  devices: ["iphone", "ipad", "mac"],
  summary: "What FediTap does, connect the first account, turn it on in the Share sheet.",
  base(w) {
    w.accounts = [];
    w.signOutEverywhere();
    w.ui.host = "feditap";
  },
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      set: (w) => {
        w.ui.app.onboarding = "welcome";
      },
      next: "Tap Continue",
      advanceWhen: (w) => w.ui.app.onboarding === "connect",
      notes: [
        "UX: One screen, three promises, one button. No account with us, no tour, no permissions asked yet.",
        "UX: The wordmark is the icon; the App Store name stays “FediTap” so it can be found by search.",
        "SwiftUI: `NavigationStack` with an `@AppStorage(\"didOnboard\")` flag; `Label` rows; `.buttonStyle(.glassProminent)` + `.controlSize(.large)`.",
        "Risk: On the Mac the same page opens in a window; keep it narrow (max 38em) so it doesn’t look stretched.",
      ],
    },
    {
      id: "connect",
      title: "Connect an account",
      set: (w) => {
        w.ui.app.onboarding = "connect";
      },
      next: "Type your server (or pick one), then tap Continue",
      advanceWhen: (w) => !!w.ui.auth,
      notes: [
        "UX: Connecting is app-only: extensions can’t reliably present the sign-in session. Everything starts here.",
        "UX: Accepts a server (`social.example`) or a full handle (`@mira@social.example`). Suggestions are a short fixed list, not a directory.",
        "UX: The reassurance sits under the field: FediTap never sees the password.",
        "SwiftUI: `TextField` with `.keyboardType(.URL)`, `.textInputAutocapitalization(.never)`, `.onSubmit`; `List` of suggestions filtered as you type.",
        "Q: Should Continue also be offered as the keyboard’s Go key only (no button)? Keeping both for discoverability.",
      ],
    },
    {
      id: "unsupported",
      title: "A server that can’t be used",
      set: (w) => {
        w.ui.app.onboarding = "connect";
        w.ui.connectField = "legacy.example";
        w.ui.connectError = { kind: "unsupported", host: "legacy.example" };
      },
      next: "Pick another server, or edit the field",
      advanceWhen: (w) => !!w.ui.auth,
      notes: [
        "UX: Say what is wrong and what FediTap needs, in plain words. The field edge turns red and the error is announced (`role=alert`).",
        "UX: Never block with a dead end: suggestions stay below the field.",
        "SwiftUI: `AccessibilityNotification.Announcement` on error; keep focus in the field.",
      ],
    },
    {
      id: "system-alert",
      title: "System asks to sign in",
      set: (w) => {
        w.ui.app.onboarding = "connect";
        w.ui.connectField = "social.example";
        w.ui.auth = { stage: "alert", host: "social.example", accountId: "" };
      },
      next: "Tap Continue",
      advanceWhen: (w) => w.ui.auth?.stage === "browser",
      notes: [
        "UX: This alert is the system’s, not ours. It is the price of sharing Safari’s sign-in; the copy cannot change.",
        "SwiftUI: `@Environment(\\.webAuthenticationSession)` → `authenticate(using:callback:additionalHeaderFields:)` with `prefersEphemeralWebBrowserSession = false`.",
        "Risk: The alert appears even if the person is already signed in on the server; the consent page is then one tap.",
      ],
    },
    {
      id: "consent",
      title: "Approve on the server",
      set: (w) => {
        w.ui.app.onboarding = "connect";
        w.ui.auth = { stage: "browser", host: "social.example", accountId: "" };
      },
      next: "Tap Authorize",
      advanceWhen: (w) => w.ui.app.onboarding === "enable",
      notes: [
        "UX: The page is the server’s own. It shows who is signed in (the Safari session), which is the whole point of reusing it.",
        "UX: Cancel and Deny both return to Connect with “Sign-in was cancelled.” and change nothing.",
        "SwiftUI: OAuth 2 authorisation code with PKCE; the callback comes back through `ASWebAuthenticationSession`, FediTapKit exchanges the code and stores the token in the Keychain.",
      ],
    },
    {
      id: "enable",
      title: "Turn on the Share sheet",
      set: (w) => {
        w.accounts = [structuredClone(w.account("mira") ?? w.accounts[0])].filter(Boolean);
        signedIn(w);
        w.ui.app.onboarding = "enable";
      },
      next: "Follow the steps, then tap Done",
      advanceWhen: (w) => w.ui.app.onboarding === null,
      notes: [
        "UX: Extensions are off in the Share sheet until turned on once. Say exactly where to tap: More in the app row, then Edit Actions › Favorites keeps FediTap on top.",
        "UX: The page also mentions the Safari extension (coming in 1.1) so people aren’t surprised later; it is opt-in and explained in Settings then (F16).",
        "UX: “I’ll do it later” is always there; Settings › Turn on in the Share sheet repeats this page.",
        "Q: iOS can’t open the Share sheet’s More menu for us. Is a short looping video worth it, or is the text enough?",
        "SwiftUI: plain `Text` steps; on the Mac the path is System Settings › Extensions › Sharing.",
      ],
    },
    {
      id: "home",
      title: "The app",
      set: (w) => {
        signedIn(w);
        inApp(w, "open");
      },
      next: "Open Safari and share a link (F2)",
      notes: [
        "UX: After setup the app is quiet: paste a link, or Share from anywhere. Recent fills as you use it.",
        "SwiftUI: `TabView` with `Tab(\"Open\", systemImage: \"link\")` etc.; floating Liquid Glass tab bar on iPhone, sidebar on iPad and Mac (`.tabViewStyle(.sidebarAdaptable)`).",
      ],
    },
  ],
};
