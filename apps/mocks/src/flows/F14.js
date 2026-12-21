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
        "UX: Few settings, all in plain words. Accounts live in their own tab; Settings holds defaults and system help.",
        "SwiftUI: `Form` with `Section`; on the Mac the `Settings` scene (⌘,) with the same content in a `TabView`.",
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
      title: "Share sheet help",
      set: (w) => {
        inApp(w, "settings");
        w.ui.app.onboarding = "enable";
      },
      next: "(same page as first launch)",
      notes: ["UX: The one-time setup page can be reopened any time."],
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
