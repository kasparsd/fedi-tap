import { done, inApp, inExtension, looking } from "./helpers.js";

const THREE = ["mira", "lumen", "mira-tiny"];

/** @type {import('./index.js').Flow} */
export default {
  id: "F8",
  title: "Several accounts",
  group: "Accounts",
  devices: ["iphone", "ipad", "mac"],
  summary: "One action card per account under the post: like as one, repost as another, a WordPress card without Bookmark, a card that fails with Try Again, reply as the second account; add and remove an account.",
  base(w) {
    w.signInOnDevice(THREE);
    w.activeId = "mira";
  },
  steps: [
    {
      id: "cards",
      title: "An action card per account",
      set: (w) => inExtension(w, "post"),
      next: "Scroll down, then tap Like in the first card",
      advanceWhen: (w) => w.reaction("post", "mira").liked,
      notes: [
        "UX (owner): No account switcher and no long-press menu. Under the post, every connected account has its own card: avatar, name and handle, then the actions its server supports with its own state for this post. “Scrolling on iOS is cheap”, so each account is one tap away, nothing is hidden, and you see at a glance which of your accounts already liked or followed.",
        "UX: The most recently used account comes first; with one account (F2) the same card is shown, lighter. There is no “do it as all accounts” button: repeating a like from several accounts reads as spam.",
        "UX: Three cards fit in about one extra screen on an iPhone: the card is a header line plus one row of icon-over-label buttons (at least 44 pt), not a stack of full-width buttons. At accessibility text sizes the buttons reflow to icon-beside-label rows and the sheet scrolls.",
        "SwiftUI: `ScrollView`/`List` with `ForEach(accounts.sortedByLastUse) { AccountCard($0) }`, a `Section` per account (`.listSectionSpacing(.compact)`); each card is its own view with its own `@State` and `.task(id: account.id)`; shared model in the app group so the app and the extension agree.",
        "Risk: Opening the card asks every connected account’s own server about the link at once. Only your own servers, and only when you open the card; the page is never sent anywhere else. Passive page detection in Safari (F16) never asks any of them.",
      ],
    },
    {
      id: "four",
      title: "A Bluesky account among them",
      set: (w) => {
        w.addBluesky();
        w.signInOnDevice([...THREE, "mira-bsky"]);
        inExtension(w, "post");
      },
      next: "Scroll down to the Bluesky card",
      notes: [
        "UX: A fourth account, on another network, is not a card when it can’t act on the link. The post is a Mastodon post, so the Bluesky account is one compact row in an “Other Accounts” section after the cards, with the reason once in the section footer and Post Link once, and nothing to press for Like. The cards above are unchanged. The full Bluesky flow is F17.",
        "UX: Each card names its service after the handle for non-Mastodon accounts (“@mira.pds.example · Bluesky”, “blog.example · WordPress”), so different buttons per card are explained.",
        "SwiftUI: the card asks its account’s backend to resolve the link (`backend(for: account).resolve(link)`) and renders `.unavailable` for a link that backend doesn’t claim; no `if account.network == …` in the view.",
        "Mac: the Post menu’s shortcuts (⌘L Like, ⇧⌘R Repost, ⌘R Reply…) act on the focused account card, which is the top one (the most recently used account) until another is focused; the Account menu’s ⌘1…⌘4 move focus between the cards. The menu items disable themselves when that card’s account can’t do the action (Bookmark on Bluesky).",
      ],
    },
    {
      id: "looking-up",
      title: "Cards load on their own",
      set: (w) => {
        inExtension(w, "post");
        looking(w, "lumen", "mira-tiny");
      },
      next: "(wait: each card finishes by itself)",
      notes: [
        "UX: Each card resolves the post through its own server, so cards load one by one: a skeleton and a card notice, “Looking Up on blog.example…”, in the cards still waiting, the buttons in the card that has answered. The post card shows as soon as the public fetch or any lookup succeeds, so the sheet never waits for the slowest server.",
        "SwiftUI: `.task(id: account.id)` per card (cancelled when the sheet closes); the skeleton is the real layout with `.redacted(reason: .placeholder)`, so nothing jumps when the answer arrives.",
        "Risk: Three servers answer at three speeds; a card that takes over 15 seconds becomes “Can’t Reach …” with Try Again (below).",
      ],
    },
    {
      id: "liked-one",
      title: "Like as one account",
      set: (w) => {
        inExtension(w, "post");
        done(w, "like", "post", "mira");
      },
      next: "Tap Repost in the third card",
      advanceWhen: (w) => w.reaction("post", "mira-tiny").reposted,
      notes: [
        "UX: Only @mira@social.example’s card changed: the heart fills and reads “Liked”. The other cards still say Like, because they haven’t liked it. There is no “Liked as @mira@…” caption: the card already says who.",
        "SwiftUI: each card’s buttons are `Toggle(isOn:)` bound to that account’s own `Reaction` for the post, so a like in one card can’t leak into another.",
      ],
    },
    {
      id: "reposted-another",
      title: "Repost as another account",
      set: (w) => {
        inExtension(w, "post");
        done(w, "like", "post", "mira");
        done(w, "repost", "post", "mira-tiny");
      },
      next: "(the account you used last moves to the top)",
      notes: [
        "UX: The card of the account you used last moves to the top, so a second action as it is one tap away; the others keep their order. Reposted cards show the filled repost symbol, liked ones the filled heart (all in the accent colour): you can read the state of all accounts without opening anything.",
        "SwiftUI: the order is `lastUsedAt` in the shared `AccountStore`, updated when an action succeeds.",
      ],
    },
    {
      id: "wordpress",
      title: "A WordPress account has no Bookmark",
      set: (w) => {
        inExtension(w, "post");
        done(w, "like", "post", "mira");
        done(w, "repost", "post", "mira-tiny");
        done(w, "follow", "post", "lumen");
        w.lastUsed = ["mira", "mira-tiny", "lumen"];
      },
      next: "(note: the blog’s card has four buttons)",
      notes: [
        "UX: Each card lists only what its account’s server supports. A WordPress ActivityPub account (@lumen@blog.example) has no Bookmark, so its card has Like, Repost, Reply and Follow. A small “WordPress” after its handle says why. The row stays evenly spaced, so cards of different kinds still line up.",
        "UX: Follow is per account too: @lumen already follows the author (“Following”), the other accounts don’t. The author’s Follow button used to sit in the post card’s header; it lives in each card now.",
        "UX: Capabilities come from discovery, not from a name check, so the same card works for a server FediTap has never seen.",
        "SwiftUI: `account.capabilities.actions` drives `ForEach(actions)`; no `if account.software == …` in the view.",
      ],
    },
    {
      id: "one-fails",
      title: "One card can’t reach its server",
      set: (w) => {
        inExtension(w, "post");
        w.down = ["tiny.example"];
      },
      next: "Tap Try Again in the card",
      advanceWhen: (w) => !w.down.length,
      notes: [
        "UX: A server that doesn’t answer fails only its own card: “Can’t Reach tiny.example” (`wifi.exclamationmark`, secondary: the server is the problem, not something the person did) with Try Again, in the card’s own place so nothing moves. The post and the other cards keep working. No alert, no toast.",
        "SwiftUI: the card’s `.task` stores `.failed(error)`; Try Again sets it back to `.loading` and re-runs the lookup; `AccessibilityNotification.Announcement` says which account failed.",
      ],
    },
    {
      id: "reply-second",
      title: "Reply as the second account",
      set: (w) => {
        inExtension(w, "post");
        done(w, "like", "post", "mira");
        w.lastUsed = ["mira", "lumen", "mira-tiny"];
        w.openReply("ext", "lumen");
      },
      next: "Write the reply and tap Post",
      notes: [
        "UX: Reply in a card opens the reply composer as that account: the original post as the same card as in the Share card, “Replying as @lumen@blog.example” under the text area, and no From row, because the card you pressed already chose. The From row is only for new posts (F15).",
        "UX: Back at the post, that card says “Reply Sent” with View Reply and moves to the top.",
        "SwiftUI: `Button(\"Reply\") { path.append(.reply(post, as: account)) }`; the composer takes the account as a parameter instead of reading a global “current account”.",
      ],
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
        "UX: Account management lives in a detail screen, as in Mail › Accounts: server and software, Sign Out on This iPhone, and a destructive Remove Account… at the bottom (HIG Managing accounts: a clear way to initiate account deletion). Sign In… appears when the account is signed out. There is no “Use for One-Tap Actions” setting: Shortcuts actions take an Account parameter (F13) and the Mac’s Post menu acts on the focused account card (below).",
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
