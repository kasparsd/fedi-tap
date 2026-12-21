import { done, inApp, inExtension } from "./helpers.js";

const THREE = ["mira", "lumen", "mira-tiny"];

/** @type {import('./index.js').Flow} */
export default {
  id: "F8",
  title: "Several accounts",
  group: "Accounts",
  devices: ["iphone", "ipad", "mac"],
  summary: "Choose the account from the toolbar menu, act as another account with a long press, add and remove accounts.",
  base(w) {
    w.signInOnDevice(THREE);
    w.activeId = "mira";
  },
  steps: [
    {
      id: "acting-as",
      title: "The account menu",
      set: (w) => inExtension(w, "post"),
      next: "Tap your avatar and choose the second account",
      advanceWhen: (w) => w.activeId === "lumen",
      notes: [
        "UX: With more than one account the toolbar shows the current account’s avatar as a menu (the pattern of Safari’s profile chooser, Mail’s account chooser and Ivory): one checkmark item per account. With one account there is no control. The caption under the actions (“Liked as @mira@social.example”) says who acted; the old “Acting as” strip is gone.",
        "UX: The choice persists (shared with the app) until changed. In the app’s Open tab the same menu sits in its toolbar.",
        "SwiftUI: `ToolbarItem(placement: .topBarTrailing) { Menu { Picker(\"Account\", selection: $current) { ForEach(accounts) { Label($0.handle, …).tag($0.id) } } } label: { AvatarView(current) } }` (or `.toolbarTitleMenu`, verify); VoiceOver reads name and handle, a revoked account has a “Session ended” badge; state in the shared `AccountStore`.",
      ],
    },
    {
      id: "menu-open",
      title: "Choose an account",
      set: (w) => {
        inExtension(w, "post");
        w.ui.accountMenu = true;
      },
      next: "Choose @lumen",
      advanceWhen: (w) => w.activeId === "lumen",
      notes: ["UX: The menu lists handles with the current one checked; a session that ended says so in the item."],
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
        "UX: A long press lists the connected accounts, one `Toggle` item each (“Like as @mira@tiny.example”), with a checkmark where it is already liked; choosing one acts as that account without switching. No header (“A context menu seldom displays a title”) and no dimmed items: accounts that can’t do it (no Bookmark on a WordPress account) are left out.",
        "UX: There is no “all accounts” entry on purpose: repeating a like from several accounts reads as spam.",
        "SwiftUI: `Menu { ForEach(accounts) { a in Toggle(\"Like as \\(a.handle)\", isOn: …) } } label: { … } primaryAction: { like() }` (tap acts as the current account, long press opens the menu); right-click on the Mac and iPad pointer comes free. VoiceOver can’t long press this way, so each account is also an `.accessibilityAction(named: \"Like as …\")`, and the account menu above is the visible route. Shortcuts on the Mac: ⌘L like, ⇧⌘R repost, ⌘B bookmark.",
        "UX: Discoverability: a TipKit tip (`.popoverTip`, shown once after the second account is added) says “Press and hold an action to use another account”. It replaces the sentence that used to be printed under the actions and in Accounts.",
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
      notes: ["UX: The caption names who acted (“Liked as @mira@tiny.example”). The Like button on the card still reflects the current account, which hasn’t liked it."],
    },
    {
      id: "accounts-tab",
      title: "Accounts in Settings",
      set: (w) => inApp(w, "accounts"),
      next: "Tap Add Account (the plus)",
      advanceWhen: (w) => w.ui.app.sheet === "connect",
      notes: [
        "UX: Accounts is app-only: connecting, removing and syncing are about your accounts, not the thing in front of you. It lives inside Settings (the first row; on the Mac the Accounts pane of the Settings window), not as a tab of its own.",
        "UX: Each row: avatar, name, handle; a row opens that account’s page. There is one Add control, the toolbar plus (the Mac pane has + and − under the list).",
        "SwiftUI: `List` of `NavigationLink`s; `.swipeActions(edge: .trailing) { Button(\"Remove\", role: .destructive) }` and `.contextMenu` with the same items; on the Mac an `HSplitView` of list and detail.",
      ],
    },
    {
      id: "account-page",
      title: "An account",
      set: (w) => {
        inApp(w, "accounts");
        w.ui.app.route = "account";
        w.ui.app.accountId = "mira-tiny";
      },
      next: "Tap Remove Account…",
      advanceWhen: (w) => w.ui.app.sheet === "confirmRemove",
      notes: [
        "UX: Account management lives in a detail screen, as in Mail › Accounts: server and software, Use for One-Tap Actions, Sign Out on This iPhone, and a destructive Remove Account… at the bottom (HIG Managing accounts: a clear way to initiate account deletion). Reconnect… replaces the toggle when the session ended.",
        "SwiftUI: a `Form` with `Section`s and `Button(role: .destructive)`.",
      ],
    },
    {
      id: "add",
      title: "Add an Account",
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
      next: "Tap Remove Account",
      advanceWhen: (w) => !w.account("mira-tiny"),
      notes: [
        "UX: Remove is destructive and affects every device (the list syncs), so it asks first and says what stays: posts on the server.",
        "UX: “Sign Out on This iPhone” (on the account’s page) keeps the account in the list for the other devices. The dialog’s destructive button is on top and Cancel at the bottom; on iPad it is a popover anchored to the row.",
        "SwiftUI: `.confirmationDialog(\"Remove …?\", isPresented:) { Button(\"Remove Account\", role: .destructive) }`; revoke the token on the server when possible.",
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
