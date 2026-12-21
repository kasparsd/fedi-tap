import { done, inApp, inSafari, signedIn } from "./helpers.js";

const CREDIT =
  "Credit: the idea and the resolution states follow FediFox (github.com/pfefferle/fedifox) and the ActivityPub HTML discovery link (`<link rel=\"alternate\" type=\"application/activity+json\">`); atproto detection follows the web app’s (`<meta name=\"at:alternate\">`, `site.standard.document`).";

/** @param {import('../model/world.svelte.js').World} w @param {string} t */
function page(w, t) {
  signedIn(w);
  inSafari(w, t);
}

/** A page with the popup open. @param {import('../model/world.svelte.js').World} w @param {string} t */
function popup(w, t) {
  page(w, t);
  w.ui.sx.popup = true;
}

/** @type {import('./index.js').Flow} */
export default {
  id: "F16",
  title: "Safari extension (1.1)",
  group: "Share sheet",
  devices: ["iphone", "ipad", "mac"],
  summary:
    "Version 1.1: the card for the current tab in Safari, with a toolbar icon that says what was found (a Fediverse post, a Bluesky post or both), an opt-in page badge, a context menu and a takeover of other servers’ Follow dialog.",
  base(w) {
    signedIn(w);
  },
  steps: [
    {
      id: "toolbar",
      title: "The FediTap button, not checked",
      set: (w) => {
        page(w, "post");
        w.ui.sx.menu = w.device === "iphone";
      },
      next: "Click the FediTap button (iPhone and iPad: tap aA, then FediTap)",
      advanceTo: "found-on-page",
      advanceWhen: (w) => w.ui.sx.popup,
      notes: [
        "UX: Version 1.1, not 1.0. The Share card keeps working everywhere; Safari gets a faster path for the current tab.",
        "UX: By default it needs no website access (`activeTab`): the icon stays grey (“not checked”) until the person opens it. Grey is not an error.",
        "UX: On the Mac it is a toolbar button; on iPhone and iPad it sits in the page menu (aA) under Extensions.",
        "SwiftUI: a Safari Web Extension target (`manifest.json`, `action.default_popup`) inside the app bundle.",
        "Q: To verify on device: how visible the per-tab icon state is on iPhone and iPad, where extension icons sit inside the page menu.",
        CREDIT,
      ],
    },
    {
      id: "checking",
      title: "Checking this page",
      set: (w) => {
        popup(w, "post");
        w.ui.sx.checking = true;
      },
      next: "(wait: the popup checks by itself)",
      notes: [
        "UX: State 1 of 6: the icon pulses grey and the popup says “Checking this page…”. Always words, never only a colour (VoiceOver reads the same sentence).",
        "UX: Opening the popup is when FediTap may ask the person’s server; passive detection never does (see the opt-in step).",
        CREDIT,
      ],
    },
    {
      id: "found-on-page",
      title: "Found on this page",
      set: (w) => popup(w, "post"),
      next: "Tap Like in your account’s group",
      advanceWhen: (w) => w.reaction("post").liked,
      notes: [
        "UX: State 2: the page links to its ActivityPub object (discovery link), or the address is one. Icon: accent with a badge that says what was found: F (Fediverse post), B (Bluesky post), FB (both) or @ (a profile). Popup: the headline “Fediverse post by @noor@pixel.example” and, as the footer under the post card, “Found on this page.”",
        "UX: Same actions as the Share card, as toggles (pressing again undoes) in one group of rows per connected account (header: avatar and handle), so there is no account menu in the popup; each group loads, fails or says “Signed Out” on its own, as a notice row at the bottom of the group (divider, symbol, one fragment, one action). It is HTML, not SwiftUI, so it is built to look like system controls: system font and colours, `color-scheme`, grouped inset rows of at least 44 px stacked vertically (not three cramped buttons), `prefers-reduced-motion`. There is no wordmark or “Icon: …” line: Safari already shows the extension’s name and icon, and the icon state is in the headline and the badge (with an accessible name).",
        "Risk: The popup is JavaScript and talks to a native handler in the app bundle (`SafariWebExtensionHandler`, native messaging). Tokens never enter the JavaScript or the page.",
        "Q: Share the Svelte components with the web app (`src/components`) and swap `fetch` for native messaging? That keeps wording identical.",
        CREDIT,
      ],
    },
    {
      id: "several-accounts",
      title: "Several accounts in the popup",
      set: (w) => {
        popup(w, "post");
        signedIn(w, ["mira", "lumen", "mira-tiny"]);
        w.down = ["tiny.example"];
      },
      next: "Tap Like in the group of the account you want",
      advanceWhen: (w) => Object.values(w.reactions).some((r) => r.liked),
      notes: [
        "UX: The popup follows the Share card (F8): one group of rows per connected account under the headline, most recently used first, each with that account’s own state and only the actions its server supports (the WordPress account has no Bookmark). A server that doesn’t answer shows “Couldn’t reach tiny.example.” with Retry in its own group.",
        "UX: The popup is a scrolling list like the card; there is no account picker. Rows stay 44 px and stacked, as everywhere in the popup.",
        "Risk: Opening the popup asks every connected account’s own server about the page’s address, all at once. Only your own servers, and only when you open the popup; passive detection never does.",
        "WebExtension: one `browser.runtime.sendNativeMessage({ resolve, account })` per account, rendered as each answer arrives.",
      ],
    },
    {
      id: "bluesky-post",
      title: "A Bluesky post",
      set: (w) => {
        popup(w, "bsky");
        w.addBluesky();
        signedIn(w, ["mira", "mira-bsky"]);
      },
      next: "Tap Like in the Bluesky group",
      advanceWhen: (w) => w.reaction("bsky", "mira-bsky").liked,
      notes: [
        "UX: A bsky.app address is recognised from the address alone (the web app’s `claims`), so the popup says “Bluesky post by @noor.pds.example. Found from the link.” without asking anyone; the post itself is then read from Bluesky’s public view. The icon badge is B.",
        "UX: One group per account again. The Bluesky account’s group has Like, Repost, Reply and Follow (no Bookmark); the Mastodon account is not a group but a row in one “Other Accounts” group after them, with the reason once in the footer (“This link is a Bluesky post…”) and Post Link once. Each group is the account’s own backend answering.",
        "WebExtension: the same native message (`resolve`, per account); the detection of the address is the shared `claims` list, so a new network adds an entry, not a branch.",
        CREDIT,
      ],
    },
    {
      id: "both",
      title: "A page that names both networks",
      set: (w) => {
        popup(w, "both");
        w.addBluesky();
        signedIn(w, ["mira", "mira-bsky"]);
      },
      next: "Tap Like in either group",
      advanceWhen: (w) => w.reaction("both", "mira").liked || w.reaction("both", "mira-bsky").liked,
      notes: [
        "UX: A blog post can carry an ActivityPub object (`rel=\"alternate\"`) and a Bluesky post (`at:alternate`, `site.standard.document`) at once. Headline: “This page names a Fediverse post and a Bluesky post.” Badge: FB.",
        "UX: Each account’s group acts on its own network’s object and says so in its header when it differs from the page (“Fediverse post”, “Bluesky post”). A like from the Bluesky group never touches the Mastodon post and the reverse. Bridged posts (Bridgy Fed) are not mixed in; a later version could offer the other network’s object.",
        "Risk: Only head tags the page itself serves are read passively; the post behind them is read when the popup opens.",
        CREDIT,
      ],
    },
    {
      id: "bluesky-blog",
      title: "A page that names only a Bluesky post",
      set: (w) => {
        popup(w, "blogBsky");
        w.addBluesky();
        signedIn(w, ["mira", "mira-bsky"]);
      },
      next: "Tap Repost in the Bluesky group",
      advanceWhen: (w) => w.reaction("blogBsky", "mira-bsky").reposted,
      notes: [
        "UX: The page has only `at:alternate`. The Bluesky group acts on that post (its header says “Bluesky post”); the Mastodon account is listed under “Other Accounts” with Post Link. A page with only a `site.standard.document` link and no Bluesky post would be “Nothing to act on here”.",
        CREDIT,
      ],
    },
    {
      id: "acted",
      title: "Already acted on",
      set: (w) => {
        popup(w, "post");
        done(w, "like", "post");
      },
      next: "(the toolbar icon shows a ✓ badge)",
      notes: ["UX: State 7: the badge becomes ✓ when any account acted and the popup shows that account’s row as “Liked”; pressing Liked again unlikes. Visible later, on a reload, after a check."],
    },
    {
      id: "found-via-server",
      title: "Found through your server",
      set: (w) => popup(w, "images"),
      next: "(the popup says how it was found)",
      notes: [
        "UX: State 3: the page has no discovery link; the person’s server resolved the address (Mastodon search). Popup: “Fediverse post by @tomas@photo.example. Found through social.example.” The icon is plain accent, no badge.",
        "UX: Saying which way it was found matters: it also tells the person their server was asked, and makes a wrong match easy to spot. The Share card shows the same line under the post.",
        CREDIT,
      ],
    },
    {
      id: "author-only",
      title: "Only the author is on the Fediverse",
      set: (w) => popup(w, "article"),
      next: "(Follow, Mention or Write a Post with This Link)",
      notes: [
        "UX: State 4: `fediverse:creator` names an author but the page isn’t a post. Icon: half accent. Popup: “Written by @priya@social.example” with Follow, Mention, Write a Post with This Link, and the footer “This article isn’t on the Fediverse, but its author is.”",
        "UX: Follows F5; the composer opens in the popup or hands over to the Share card’s composer.",
      ],
    },
    {
      id: "none",
      title: "Nothing to act on here",
      set: (w) => popup(w, "plain"),
      next: "(Write a Post with This Link)",
      notes: ["UX: State 5: the icon stays grey and the popup says “Nothing to act on here.” with the one useful action. Neutral on purpose: it holds for every connected account, on any network."],
    },
    {
      id: "failed",
      title: "Couldn’t check",
      set: (w) => popup(w, "failing"),
      next: "Tap Try Again",
      notes: ["UX: State 6: offline, the server refused or it timed out. Icon: grey with !. Popup: “No Internet Connection” (offline) or “Can’t Reach …” with Try Again. The popup stays calm; it is not an alert."],
    },
    {
      id: "optin",
      title: "Opt in, explained in the app",
      set: (w) => {
        inApp(w, "settings");
        w.ui.app.route = "safari";
      },
      next: "Turn on Detect Posts on Pages",
      advanceWhen: (w) => w.sxDetect || w.ui.sx.perm,
      notes: [
        "UX: Detection (a badge when a page has a Fediverse or Bluesky post) and the Follow-dialog takeover need access to all websites. Safari warns strongly, so the app explains first, in plain words. It is off by default.",
        "UX: Passive detection never asks your server. It looks only at the page itself: the ActivityPub discovery link, the atproto tags (`at:alternate`, `site.standard.document`), the `fediverse:creator` tag, the address of a Bluesky post or profile, and the linked ActivityPub document on the same site. Asking your server about an address tells it what you are reading, so that happens only when you open the popup.",
        "SwiftUI: a `Toggle` that opens the extension’s settings (`SFSafariApplication.showPreferencesForExtension`).",
        CREDIT,
      ],
    },
    {
      id: "permission",
      title: "Safari asks for access",
      set: (w) => {
        inApp(w, "settings");
        w.ui.app.route = "safari";
        w.ui.sx.perm = true;
      },
      next: "Tap Always Allow",
      advanceWhen: (w) => !w.ui.sx.perm && w.sxDetect,
      notes: [
        "UX: This is Safari’s own warning; the copy can’t be changed. Because the app prepared the person, it should not be a surprise.",
        "Risk: People may choose Allow for One Day; the badge then stops tomorrow. The app’s settings page should show when access ends.",
      ],
    },
    {
      id: "badge",
      title: "The badge appears on the next page",
      set: (w) => {
        page(w, "post");
        w.sxDetect = true;
      },
      next: "(without opening anything, the icon shows a P badge)",
      notes: [
        "UX: With detection on, the toolbar icon shows the state when a page loads: accent with an F badge here (B for a Bluesky post, FB for both). On iPhone the aA menu shows a dot and the FediTap item a pill.",
        "UX: Silent everywhere else: no notifications; a grey icon on pages with nothing to act on.",
        "Risk: “Found through your server” is never shown passively; that would need asking the server.",
        CREDIT,
      ],
    },
    {
      id: "context-menu",
      title: "Page context menu (Mac)",
      devices: ["mac"],
      set: (w) => {
        page(w, "post");
        w.sxDetect = true;
        w.ui.sx.context = true;
      },
      next: "Choose Like with FediTap",
      notes: [
        "UX: From FediFox, network-neutral: Like with FediTap, Repost with FediTap and Copy Link with FediTap in the page’s context menu act without opening the popup, as the focused account card (the most recently used account); on a page with posts on both networks they act on the top card’s own post. The status shows as in the Share card.",
        "WebExtension: `contextMenus` permission; entries only appear on pages where detection found an object.",
        CREDIT,
      ],
    },
    {
      id: "weblink",
      title: "A web+ link opens the popup",
      set: (w) => {
        popup(w, "post");
        w.ui.sx.weblink = true;
      },
      next: "(the popup opens over the current page)",
      notes: [
        "UX: A `web+activitypub:` or `acct:` link in Safari opens the popup over the page you’re on instead of leaving it. In the app (F13) FediTap is also the system handler for these schemes.",
        "Q: To verify on device: whether a content script can take over `web+` link clicks in Safari (it has no `registerProtocolHandler`).",
      ],
    },
    {
      id: "remote",
      title: "A foreign server’s Follow dialog",
      set: (w) => {
        page(w, "remote");
        w.sxDetect = true;
      },
      next: "Tap Follow…",
      advanceWhen: (w) => w.ui.sx.popup,
      notes: [
        "UX: When you press Follow on a server you’re not on, it asks you to type your handle to continue. FediTap offers “Follow with FediTap…” in its place, as a banner above the form. It names no account: with several accounts, picking one in the banner would be an account switcher by another name.",
        "UX: Follow… opens the popup (next step) with the per-account cards, scrolled to Follow. The server’s own form stays and the banner can be ignored.",
        "Risk: Needs access to all websites (opt-in above). The banner is inserted by a content script and must never read the page’s other content.",
      ],
    },
    {
      id: "remote-popup",
      title: "Follow, per account",
      set: (w) => {
        signedIn(w, ["mira", "lumen", "mira-tiny"]);
        inSafari(w, "remote");
        w.sxDetect = true;
        w.ui.sx.popup = true;
      },
      next: "Tap Follow in the account you want",
      advanceWhen: (w) => ["mira", "lumen", "mira-tiny"].some((id) => w.reaction("remote", id).follow !== "no"),
      notes: [
        "UX: The popup is the usual one for a profile: a group of rows per account (header: avatar and handle), scrolled so the first Follow is in view; the account to follow as is chosen by tapping its Follow. A Bluesky account would be listed under “Other Accounts” here, as in the Share card.",
        "UX: Locked accounts answer “Requested” on the Follow row (a clock, secondary), as everywhere.",
        "WebExtension: the content script only posts the banner’s click to the popup (`browser.runtime.sendMessage`); the popup does the per-account work, so the page never learns which accounts exist.",
      ],
    },
    {
      id: "remote-done",
      title: "Followed",
      set: (w) => {
        signedIn(w, ["mira", "lumen", "mira-tiny"]);
        inSafari(w, "remote");
        w.sxDetect = true;
        done(w, "follow", "remote", "mira");
      },
      next: "(the banner now reads “Following with FediTap”, with Manage…)",
      notes: ["UX: Same wording as elsewhere: “Requested” on the Follow row for a locked account. The banner offers Manage… (it reopens the popup), where Following toggles back to Follow; there is no Undo toast."],
    },
  ],
};
