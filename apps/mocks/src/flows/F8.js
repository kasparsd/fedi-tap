import { done, inApp, inExtension } from "./helpers.js";

const THREE = ["mira", "lumen", "mira-tiny"];

/** @type {import('./index.js').Flow} */
export default {
  id: "F8",
  title: "Several accounts",
  group: "Accounts",
  devices: ["iphone", "ipad", "mac"],
  summary: "Switch in the sheet, act as another account with a long press, add and remove accounts.",
  base(w) {
    w.signInOnDevice(THREE);
    w.activeId = "mira";
  },
  steps: [
    {
      id: "acting-as",
      title: "Acting as",
      set: (w) => inExtension(w, "post"),
      next: "Tap the second avatar",
      advanceWhen: (w) => w.activeId === "lumen",
      notes: [
        "UX: With more than one account the sheet shows their avatars and “Acting as @mira@social.example”. One tap switches. With one account the row doesn’t exist.",
        "UX: The choice persists (shared with the app) until changed.",
        "SwiftUI: a `HStack` of `Button`s with `.accessibilityAddTraits(.isSelected)`; state in the shared `AccountStore`.",
      ],
    },
    {
      id: "switched",
      title: "A WordPress account",
      set: (w) => {
        inExtension(w, "post");
        w.activeId = "lumen";
      },
      next: "(note: no Bookmark here)",
      notes: [
        "UX: The actions adapt to what the account’s server supports: ActivityPub-client servers (this blog) have no Bookmark.",
        "UX: Capabilities come from discovery, not from a name check.",
      ],
    },
    {
      id: "long-press",
      title: "Press and hold: act as another account",
      set: (w) => {
        inExtension(w, "post");
        w.ui.actionMenu = "like";
      },
      next: "Press and hold Like (or right-click), then choose an account",
      advanceWhen: (w) => Object.values(w.reactions).some((r) => r.liked),
      notes: [
        "UX: A long press lists every connected account with its state for this post. “Like as @mira@tiny.example” acts as that account without switching.",
        "UX: There is no “all accounts” entry on purpose: repeating a like from several accounts reads as spam.",
        "SwiftUI: `.contextMenu { ForEach(accounts) { Button(\"Like as \\(handle)\") { … } } }`; right-click on the Mac and iPad pointer comes free.",
        "Q: The long press is hidden by nature. “Press and hold an action to use another account” is printed under the actions when several accounts exist; enough?",
      ],
    },
    {
      id: "liked-as-other",
      title: "Liked as the other account",
      set: (w) => {
        inExtension(w, "post");
        done(w, "like", "post", "mira-tiny");
      },
      next: "(the status names the account)",
      notes: ["UX: The status names who acted. The Like button on the card still reflects the current account, which hasn’t liked it."],
    },
    {
      id: "accounts-tab",
      title: "Accounts in the app",
      set: (w) => inApp(w, "accounts"),
      next: "Tap Add account",
      advanceWhen: (w) => w.ui.app.sheet === "connect",
      notes: [
        "UX: Accounts is app-only: connecting, removing and syncing are about your accounts, not the thing in front of you.",
        "UX: Each row: avatar, name, handle, software. The current account has a checkmark.",
        "SwiftUI: `List` with `.swipeActions` for Remove on iPhone; `Menu` in the row on the Mac.",
      ],
    },
    {
      id: "add",
      title: "Add an account",
      set: (w) => {
        inApp(w, "accounts");
        w.ui.app.sheet = "connect";
      },
      next: "Enter a server and continue (same sign-in as F1)",
      advanceWhen: (w) => !!w.ui.auth,
      notes: ["UX: The same Connect screen in a sheet. Cancel returns to the list."],
    },
    {
      id: "confirm-remove",
      title: "Remove an account",
      set: (w) => {
        inApp(w, "accounts");
        w.ui.app.sheet = "confirmRemove";
        w.ui.app.removeId = "mira-tiny";
      },
      next: "Tap Remove account",
      advanceWhen: (w) => !w.account("mira-tiny"),
      notes: [
        "UX: Remove is destructive and affects every device (the list syncs), so it asks first and says what stays: posts on the server.",
        "UX: “Sign out on this iPhone” (in the row’s menu) keeps the account in the list for the other devices.",
        "SwiftUI: `.confirmationDialog(\"Remove …?\", isPresented:) { Button(\"Remove account\", role: .destructive) }`; revoke the token on the server when possible.",
      ],
    },
    {
      id: "removed",
      title: "Removed",
      set: (w) => {
        inApp(w, "accounts");
        w.removeAccount("mira-tiny");
      },
      next: "(done)",
      notes: ["UX: The row disappears; if it was the current account, the next one takes over."],
    },
  ],
};
