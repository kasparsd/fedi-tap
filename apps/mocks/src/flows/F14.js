import { inApp, signedIn } from "./helpers.js";

/** @type {import('./index.js').Flow} */
export default {
  id: "F14",
  title: "Settings and about",
  group: "App",
  devices: ["iphone", "ipad", "mac"],
  summary: "Defaults (visibility, language), iCloud sync, open source and the web app, support.",
  base(w) {
    signedIn(w, ["mira", "lumen"]);
  },
  steps: [
    {
      id: "root",
      title: "Settings",
      set: (w) => inApp(w, "settings"),
      next: "Tap About FediTap",
      advanceTo: "about",
      advanceWhen: (w) => w.ui.app.route === "about",
      notes: [
        "UX: Few settings, all in plain words, grouped by purpose: Accounts, Posting Defaults, Sync, Share Sheet and Safari, Help, About. Accounts is the first row (it pushes the account list); on the Mac it is a pane of the Settings window. Row icons are plain tinted symbols; colour is kept for meaning.",
        "UX: Section headers are Title Case, not hand-uppercased: iOS 26 may draw grouped headers differently; whatever the OS does is the target (verify in an iOS 26 simulator).",
        "SwiftUI: `Form` with `Section(\"Header\")` inside a `NavigationStack`, pushed screens through `NavigationLink` (standard chevron back button and edge swipe); on the Mac the `Settings` scene (⌘,) with General, Accounts, Safari and About in a `TabView`, minimize and zoom dimmed.",
      ],
    },
    {
      id: "defaults",
      title: "Defaults",
      set: (w) => {
        inApp(w, "settings");
        w.defaults.visibility = "unlisted";
        w.defaults.language = "lv";
      },
      next: "(defaults apply to new posts and replies)",
      notes: [
        "UX: Visibility and language are defaults, not locks; each post can change them (F4).",
        "UX: Per-account defaults are out of scope; most people have one voice.",
      ],
    },
    {
      id: "sync",
      title: "iCloud sync",
      set: (w) => {
        inApp(w, "settings");
        w.sync = false;
      },
      next: "(the footer explains what syncs)",
      notes: [
        "UX: Says exactly what syncs (the list: names, servers, avatars) and what never does (sign-in).",
        "UX: Decided: on by default (the owner’s call); turning it off is this setting.",
      ],
    },
    {
      id: "about",
      title: "About: open source",
      set: (w) => {
        inApp(w, "settings");
        w.ui.app.route = "about";
      },
      next: "(no price, no purchase UI)",
      notes: [
        "UX: Open source with a link to the repository, and the free web app. A one-time purchase; no in-app purchases; no price shown in the app.",
        "UX: Support is a link to the repository’s issues and an email, not a chat widget.",
        "SwiftUI: `Link(destination:)`; version from `Bundle.main`. App Store privacy label: Data Not Collected.",
      ],
    },
    {
      id: "enable",
      title: "Share Sheet help",
      set: (w) => {
        inApp(w, "settings");
        w.ui.app.onboarding = "enable";
      },
      next: "(same page as first launch)",
      notes: ["UX: The one-time setup page can be reopened any time from Settings › Help › Set Up the Share Sheet, with Try It."],
    },
    {
      id: "shortcuts",
      title: "Shortcuts and Siri",
      set: (w) => {
        inApp(w, "settings");
        w.ui.app.route = "shortcuts";
      },
      next: "(see F13)",
      notes: ["UX: Lists what App Intents the app offers, so people discover them."],
    },
  ],
};
