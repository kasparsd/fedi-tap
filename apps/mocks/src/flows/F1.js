import { inApp, signedIn } from "./helpers.js";

/** @type {import('./index.js').Flow} */
export default {
  id: "F1",
  title: "First launch",
  group: "App",
  devices: ["iphone", "ipad", "mac"],
  summary: "What FediTap does, connect the first account (a server or a Bluesky handle), turn it on in the Share sheet.",
  base(w) {
    w.accounts = [];
    w.signOutEverywhere();
    w.ui.host = "feditap";
  },
  steps: [
    {
      id: "welcome",
      title: "Welcome and connect",
      set: (w) => {
        w.ui.app.onboarding = "welcome";
      },
      next: "Type your server (or pick one), then tap Continue",
      advanceWhen: (w) => !!w.ui.auth,
      notes: [
        "UX: Two steps, not three: connect, then turn on the Share sheet. The app can’t do anything without an account, so connecting is the first real task; there is no feature tour and no licence line (the App Store page carries MIT and Data Not Collected).",
        "UX: Connecting is app-only: extensions can’t reliably present the sign-in session. Accepts a server (`social.example`), a full handle (`@mira@social.example`), a Bluesky handle (`mira.bsky.social`) or a `did:`; the footer under the field lists them. Wording is network-neutral (“Connect a Mastodon or Bluesky account”); the FediTap name and mark stay. F17 shows the Bluesky path. Suggestions are a short fixed list, not a directory; they start sign-in, so they have no disclosure chevrons.",
        "UX: The reassurance sits under the field: FediTap never sees the password.",
        "SwiftUI: `Form { TextField(\"Server or handle\", text:) … }` with `.keyboardType(.URL)`, `.textContentType(.URL)`, `.textInputAutocapitalization(.never)`, `.autocorrectionDisabled()`, `.submitLabel(.go)`, `.onSubmit`; the field is a plain row (no inner border). Continue is `.buttonStyle(.borderedProminent)` with `.controlSize(.large)`, capped at about 24 em wide. `@AppStorage(\"didOnboard\")` flag.",
        "Risk: On the Mac the same page opens in a window; it is narrow (max 44em) so it doesn’t look stretched.",
      ],
    },
    {
      id: "unsupported",
      title: "A server that can’t be used",
      set: (w) => {
        w.ui.app.onboarding = "welcome";
        w.ui.connectField = "legacy.example";
      },
      next: "Pick another server, or edit the field",
      advanceWhen: (w) => !!w.ui.auth,
      notes: [
        "UX: While typing, the footer under the field says “Unsupported Server” and “This server doesn’t offer the sign-in FediTap needs.” in secondary label colour (a state, not an error); Continue is disabled. Other connect errors (no server found, cancelled) are the red first line of the footer and announced (`role=alert`).",
        "UX: Never block with a dead end: suggestions stay below the field.",
        "SwiftUI: `AccessibilityNotification.Announcement` on error; keep focus in the field.",
      ],
    },
    {
      id: "system-alert",
      title: "System asks to sign in",
      set: (w) => {
        w.ui.app.onboarding = "welcome";
        w.ui.connectField = "social.example";
        w.ui.auth = { stage: "alert", host: "social.example", accountId: "" };
      },
      next: "Tap Continue",
      advanceWhen: (w) => w.ui.auth?.stage === "browser",
      notes: [
        "UX: This alert is the system’s, not ours. It is the price of sharing Safari’s sign-in; the copy cannot change.",
        "SwiftUI: `@Environment(\\.webAuthenticationSession)` → `authenticate(using:callback:additionalHeaderFields:)` with `prefersEphemeralWebBrowserSession = false`.",
        "Risk: The alert appears even if the person is already signed in on the server; the consent page is then one tap.",
        "Q: Test on device whether `ASWebAuthenticationSession` works inside the Share extension on iOS 26 and macOS 26; if it does, the extension can connect in place (F3) and the detour through the app goes away.",
      ],
    },
    {
      id: "consent",
      title: "Approve on the server",
      set: (w) => {
        w.ui.app.onboarding = "welcome";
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
      next: "Tap Try It and turn FediTap on in the Share sheet, then tap Continue (or Skip)",
      advanceWhen: (w) => w.ui.app.onboarding === null || w.ui.share === "system",
      notes: [
        "UX: Extensions are off in the Share sheet until turned on once, and iOS has no API to do it for us. So the page teaches by doing: Try It opens the genuine share sheet on a sample link, where More turns FediTap on.",
        "UX: Primary button “Continue”, secondary “Skip” (always there). Settings › Help › Set Up the Share Sheet repeats this page. The Safari extension (1.1) is not mentioned here; it is opt-in and explained in Settings (F16).",
        "SwiftUI: `ShareLink(item: sampleURL) { Label(\"Try It\", systemImage: \"square.and.arrow.up\") }`; after the first manual share a TipKit tip (`.popoverTip`) says “Move FediTap to Favorites”. On the Mac the path is the Share menu › Edit Extensions….",
      ],
    },
    {
      id: "try-it",
      title: "Try It opens the Share sheet",
      set: (w) => {
        w.accounts = [structuredClone(w.account("mira") ?? w.accounts[0])].filter(Boolean);
        signedIn(w);
        w.ui.app.onboarding = "enable";
        w.ui.shareTarget = "post";
        w.ui.share = "system";
      },
      next: "Tap FediTap in the app row",
      advanceWhen: (w) => w.ui.share === "ext",
      notes: [
        "UX: This is the real share sheet (system UI, illustrative here). If FediTap isn’t in the app row yet, More turns it on; a second tap on FediTap runs the card on the sample link.",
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
        "UX: After setup the app is quiet: paste a link, or Share from anywhere. Recent fills as you use it. New Post is the toolbar button (⌘N).",
        "SwiftUI: `TabView` with `Tab(\"Open\", systemImage: \"link\")`, Recent and Settings; floating Liquid Glass tab bar on iPhone, sidebar on iPad (`.tabViewStyle(.sidebarAdaptable)`), a sidebar window on the Mac.",
      ],
    },
  ],
};
