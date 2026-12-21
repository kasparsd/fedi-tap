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
        "UX: Six actions: Open in FediTap, Like, Repost, Bookmark, Follow, New Post. Each takes a link and an Account parameter (shown as “as @mira@social.example”, defaulting to the most recently used account), so a Shortcut can act without opening the app. There is no “use for one-tap actions” setting in the account page any more: the choice is in the Shortcut, where it belongs. Like, Repost and Follow work for Bluesky accounts; Bookmark lists only accounts that can bookmark.",
        "SwiftUI: `@Parameter(title: \"Account\") var account: AccountEntity` (an `AppEntity` with an `EntityQuery` over the account list and `defaultValue` from the most recently used), `@Parameter(title: \"Link\") var link: URL`; the intent resolves the link through `backend(for: account)`.",
        "SwiftUI: `AppIntent` types with `@Parameter`s; `AppShortcutsProvider` makes them appear in Spotlight and Siri without setup.",
        "Risk: Intents run in the app’s process, so they can use the Keychain and `FediTapKit` directly; no extension memory limit.",
      ],
    },
    {
      id: "action",
      title: "A shortcut that uses Like",
      devices: ["iphone"],
      set: (w) => {
        w.ui.host = "shortcuts";
        w.ui.system = "shortcuts-action";
      },
      next: "(Run it from the Share sheet or the Action button)",
      notes: [
        "UX: Replaces the Apple Shortcut of the web app: a shortcut can receive links from the Share sheet and like them without a sheet at all.",
        "UX: Decided: the actions ship in 1.0 (cheap with App Intents) but are not part of onboarding; the Share card stays the main path.",
      ],
    },
    {
      id: "control-gallery",
      title: "A control for New Post",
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
      next: "Tap New Post",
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
      id: "share-menu",
      title: "Safari’s Share menu",
      devices: ["mac"],
      set: (w) => {
        inSafari(w, "post");
        w.ui.mac.menu = "file";
        w.ui.mac.sub = "share";
      },
      next: "Choose FediTap (File › Share, or the Share button in the toolbar)",
      advanceWhen: (w) => w.ui.share === "ext",
      notes: [
        "UX: FediTap is an item in Safari’s Share menu, both from the toolbar button and from File › Share. Choosing it opens the Share card as a popover under the button.",
        "SwiftUI: the Share extension (`NSExtensionPointIdentifier = com.apple.share-services`); the person turns it on once in System Settings › Extensions › Sharing, which onboarding explains.",
      ],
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
      next: "Choose New Post with FediTap",
      advanceWhen: (w) => w.ui.share === "ext",
      notes: [
        "UX: Selected text from any app becomes a post with the selection quoted, without leaving the page: right-click › Services › New Post with FediTap (or the app menu › Services).",
        "SwiftUI: an `NSServices` entry in the app’s Info.plist (`NSSendTypes` = public.utf8-plain-text); the handler opens the same composer as the Share card.",
      ],
    },
    {
      id: "services-link",
      title: "Services: Open in FediTap",
      devices: ["mac"],
      set: (w) => {
        inSafari(w, "post");
        w.ui.selection = true;
        w.ui.selectedLink = true;
        w.ui.system = "macservices";
      },
      next: "Choose Open in FediTap",
      advanceWhen: (w) => w.ui.host === "feditap",
      notes: [
        "UX: When the selected text is a link (in Mail, Messages, a note), Services › Open in FediTap opens the app on it: the post or profile with its actions, in the main window.",
        "SwiftUI: a second `NSServices` entry accepting URLs (`NSSendTypes` = public.url).",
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
