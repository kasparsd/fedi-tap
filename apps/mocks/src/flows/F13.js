import { inSafari, signedIn } from "./helpers.js";

/** @type {import('./index.js').Flow} */
export default {
  id: "F13",
  title: "System integration",
  group: "System",
  devices: ["iphone", "mac"],
  summary: "Shortcuts actions, Control Center control, Action button; on the Mac Services and web+ links.",
  base(w) {
    signedIn(w);
  },
  steps: [
    {
      id: "shortcuts",
      title: "Actions in Shortcuts",
      devices: ["iphone"],
      set: (w) => {
        w.ui.host = "shortcuts";
        w.ui.system = "shortcuts-list";
      },
      next: "Tap Like",
      advanceWhen: (w) => w.ui.system === "shortcuts-action",
      notes: [
        "UX: Six actions: Open in FediTap, Like, Repost, Bookmark, Follow, Write a post. Each takes a link and an account, so a Shortcut can act without opening the app.",
        "SwiftUI: `AppIntent` types with `@Parameter`s; `AppShortcutsProvider` makes them appear in Spotlight and Siri without setup.",
        "Risk: Intents run in the app’s process, so they can use the Keychain and `FediTapKit` directly; no extension memory limit.",
      ],
    },
    {
      id: "action",
      title: "A shortcut using Like",
      devices: ["iphone"],
      set: (w) => {
        w.ui.host = "shortcuts";
        w.ui.system = "shortcuts-action";
      },
      next: "(Run it from the Share sheet or the Action button)",
      notes: [
        "UX: Replaces the Apple Shortcut of the web app: a shortcut can receive links from the Share sheet and like them without a sheet at all.",
        "Q: Keep the Share card as the main path and treat Shortcuts as a power-user extra (proposed)?",
      ],
    },
    {
      id: "control-gallery",
      title: "A Control for Write a post",
      devices: ["iphone"],
      set: (w) => {
        w.ui.host = "shortcuts";
        w.ui.system = "control-gallery";
      },
      next: "Tap Add",
      notes: [
        "SwiftUI: `ControlWidget` with `ControlWidgetButton(action: WritePostIntent())`; controls can’t show data, only open an action.",
        "UX: Opens the composer in the app (the intent has `openAppWhenRun = true`).",
      ],
    },
    {
      id: "control-center",
      title: "In Control Center",
      devices: ["iphone"],
      set: (w) => {
        w.ui.host = "control";
      },
      next: "Tap Write a post",
      notes: ["UX: Also available on the Lock Screen and, with the Action button, from a press-and-hold."],
    },
    {
      id: "action-button",
      title: "Action button",
      devices: ["iphone"],
      set: (w) => {
        w.ui.host = "actionbutton";
        w.ui.system = "action-button";
      },
      next: "(choose the control in Settings › Action Button)",
      notes: ["UX: The same control can be the Action button’s job, so one press opens the composer."],
    },
    {
      id: "services",
      title: "Services: selected text",
      devices: ["mac"],
      set: (w) => {
        inSafari(w, "article");
        w.ui.selection = true;
        w.ui.system = "macservices";
      },
      next: "Choose Write a post with FediTap",
      notes: [
        "UX: Selected text from any app becomes a post with the selection quoted, without leaving the page.",
        "SwiftUI: an `NSServices` entry in the app’s Info.plist; the handler opens the same composer as the Share card.",
        "Q: Mac parts are minimal for now; the iPad/Mac polish pass should add the Share menu variants and Spotlight.",
      ],
    },
    {
      id: "weblink",
      title: "web+ links",
      devices: ["mac"],
      set: (w) => {
        inSafari(w, "article");
        w.ui.system = "weblink";
      },
      next: "Tap Open FediTap",
      advanceWhen: (w) => w.ui.host === "feditap",
      notes: [
        "UX: `web+activitypub:` and `web+fediverse:` links open in FediTap as the URL handler; Safari asks once.",
        "SwiftUI: `CFBundleURLTypes` for the `web+` schemes; `onOpenURL` routes to the Open tab.",
      ],
    },
  ],
};
