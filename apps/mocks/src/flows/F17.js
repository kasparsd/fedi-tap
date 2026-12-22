import { inApp, inExtension, signedIn } from "./helpers.js";

const ACCOUNTS = ["mira", "lumen", "mira-bsky"];

/** Mastodon, WordPress and Bluesky accounts are signed in; the Bluesky card comes first (it is the one that can act). @param {import('../model/world.svelte.js').World} w */
function three(w) {
  w.addBluesky();
  signedIn(w, ACCOUNTS);
  w.noteUsed("mira-bsky");
}

/** The Share card on a target, ready. @param {import('../model/world.svelte.js').World} w @param {string} target */
function share(w, target) {
  three(w);
  inExtension(w, target);
}

const SDK = "SwiftUI/FediTapKit";

/** @type {import('./index.js').Flow} */
export default {
  id: "F17",
  title: "Bluesky (atproto)",
  group: "Accounts",
  devices: ["iphone", "ipad", "mac"],
  summary:
    "Connect with a handle, share a Bluesky post with Fediverse and Bluesky accounts, a blog post that names both networks, like, repost, reply (300 graphemes, public only) and write one post to Mastodon and Bluesky.",
  base(w) {
    signedIn(w);
  },
  steps: [
    {
      id: "connect",
      title: "Connect with a handle",
      set: (w) => {
        inApp(w, "accounts");
        w.ui.app.sheet = "connect";
        w.ui.connectField = "mira.pds.example";
      },
      next: "Tap Continue",
      advanceWhen: (w) => !!w.ui.auth,
      notes: [
        "UX: The same Connect field as for a server (F1, F8): it accepts `@you@server`, a server, a Bluesky handle such as `you.bsky.social`, or a `did:`. A bare name is tried as a server first and as a handle after, as on the web. The footer lists the forms; the suggestions include one Bluesky server. No Fediverse-only wording, no new screen.",
        `${SDK}: \`Connect\` hands the text to \`backends.first { $0.claims(signIn: input) }\`, which returns an \`Authorizer\`; nothing in the view knows the network. For atproto the handle is resolved (DNS \`_atproto\` TXT or \`/.well-known/atproto-did\`), the DID document names the PDS, and the PDS names its authorization server.`,
        "Q: A PDS address (`https://bsky.social`) entered directly: supported by the web app only later (its own todo); the mock accepts it.",
      ],
    },
    {
      id: "system-alert",
      title: "System asks to sign in",
      set: (w) => {
        inApp(w, "accounts");
        w.ui.connectField = "mira.pds.example";
        w.ui.auth = { stage: "alert", host: "pds.example", accountId: "", network: "atproto", handle: "mira.pds.example", service: "Bluesky" };
      },
      next: "Tap Continue",
      advanceWhen: (w) => w.ui.auth?.stage === "browser",
      notes: [
        "UX: The system’s alert names the authorization server (`pds.example`), not the handle: the handle was only used to find it.",
        `${SDK}: \`ASWebAuthenticationSession\` with \`prefersEphemeralWebBrowserSession = false\`, as for Mastodon; the callback scheme is the client ID's host reversed (see the risk below).`,
      ],
    },
    {
      id: "consent",
      title: "Approve at the PDS",
      set: (w) => {
        inApp(w, "accounts");
        w.ui.auth = { stage: "browser", host: "pds.example", accountId: "", network: "atproto", handle: "mira.pds.example", service: "Bluesky" };
      },
      next: "Tap Authorize",
      advanceWhen: (w) => w.accounts.some((a) => a.id !== "mira" && a.network === "atproto" && w.connected[w.device].includes(a.id)),
      notes: [
        "UX: The page is the PDS’s own consent screen (made up here), with its own look; FediTap draws nothing of it. It lists what FediTap may do for the account and says it acts for `feditap.example`.",
        `${SDK}: atproto OAuth is PKCE, PAR and DPoP. A P-256 DPoP key is created in the Secure Enclave (non-extractable) in the shared Keychain access group, so the Share extension can sign requests with it; the token endpoint answers with a nonce that every proof must carry. Refresh tokens rotate and are single-use, which the per-device token decision already handles.`,
        "Risk: atproto’s `client_id` is the address of a client metadata document, so the native apps need a `native-client-metadata.json` served by the web app, and the redirect is a custom scheme built from that host reversed (`io.github.kasparsd:/callback`). FediTap’s identity is tied to the host it is served from: the dedicated-domain question must be settled before 1.0, not after.",
        "Risk: There is no reference Swift OAuth library for atproto (the browser has `@atproto/oauth-client-browser`). PAR, DPoP proofs and nonce handling are written in `FediTapKit`, which is bounded work and keeps the app dependency-free; a community package is the alternative to decide when the backend is built.",
        "Q: To verify on device with real Bluesky: the metadata is tried only against the web app’s mock server so far.",
      ],
    },
    {
      id: "share-post",
      title: "A Bluesky post, three accounts",
      set: (w) => share(w, "bsky"),
      next: "Tap Like in the Bluesky card",
      advanceWhen: (w) => w.reaction("bsky", "mira-bsky").liked,
      notes: [
        "UX: A `bsky.app` link is read from Bluesky’s public view with no sign-in, so the post shows at once (“Read from the link”). Each account’s card then asks its own backend: the Bluesky card has Like, Repost, Reply and Follow, and no Bookmark (the lexicon isn’t stable yet); the Fediverse accounts are not cards but compact rows in one “Other Accounts” section after it, with the reason once in the footer and Post Link once. “Read from the link” is the footer under the post card.",
        "UX: The Bluesky card names its service after the handle (“@mira.pds.example · Bluesky”), so a different button set is explained. It is first because it can act; the order is still most recently used first.",
        `${SDK}: \`Backend.capabilities\` gives \`actions: [.like, .repost, .reply, .follow]\`; the card renders whatever the capabilities list and never asks which protocol it is. A post's \`id\` is an \`at://\` URI with a \`cid\`; \`link\` is the page. A post is found by the author's DID, not the handle, and the answer must name that DID as its author.`,
      ],
    },
    {
      id: "liked",
      title: "Like, then Repost",
      set: (w) => {
        share(w, "bsky");
        w.applyAction("like", "bsky", "mira-bsky");
      },
      next: "Tap Repost",
      advanceWhen: (w) => w.reaction("bsky", "mira-bsky").reposted,
      notes: [
        "UX: Toggles as everywhere: the symbol fills and the label changes (“Liked”); pressing again undoes. Nothing else on screen changes, and the Fediverse cards stay as they were.",
        `${SDK}: a like or repost is a record created in the account’s repository (\`com.atproto.repo.createRecord\`); undoing deletes it by its record key, which \`act\` keeps in its result. Follow is a record too.`,
      ],
    },
    {
      id: "both",
      title: "A blog post that names both networks",
      set: (w) => share(w, "both"),
      next: "Tap Like in the Bluesky card",
      advanceWhen: (w) => w.reaction("both", "mira-bsky").liked || w.reaction("both", "mira").liked,
      notes: [
        "UX: The page carries an ActivityPub object (`rel=\"alternate\"`) and a Bluesky post (`at:alternate`, or a `site.standard.document` whose record names one). The footer under the page’s link card says what it found (“This page names a Fediverse post and a Bluesky post. Each account acts on its own.”); each account’s card acts on its own network’s object and says so in its header (“Fediverse post”, “Bluesky post”), because it differs from the page.",
        "UX: A page that names only a Bluesky post (see F16) lists the Fediverse accounts under “Other Accounts”; a page with a document link but no post is “Nothing to act on here”.",
        `${SDK}: each backend's \`resolve(link)\` returns its own target; the card holds that target, not the page. Bridged posts (Bridgy Fed) are not mixed in: acting on the other network's copy from a card is a possible later feature, and per-card resolution leaves room for it.`,
        "Risk: The page's tags are read from the page itself and need CORS-free access on the web; in the app and extension there is no CORS, but fetching an arbitrary page still has to follow the same privacy rule: only the links you share or open.",
      ],
    },
    {
      id: "reply",
      title: "Reply from the Bluesky card",
      set: (w) => {
        share(w, "bsky");
        w.openReply("ext", "mira-bsky");
        w.extDraft.text = "Lovely light on that trail. Is the causeway open at low tide?";
      },
      next: "Tap Post",
      advanceWhen: (w) => w.ui.extView === "target",
      notes: [
        "UX: The reply composer is the same one: the original post as the same card, the text area, “Replying as @mira.pds.example” under it as the footer, with Cancel and Post in the navigation bar. No @name is prefilled, because a Bluesky reply is threaded by reference, not by a mention.",
        "UX: Bluesky posts are always public, so there is no visibility menu; the note under the text says so. The counter is graphemes against 300 (an emoji or an accented letter is one), shown in the bar.",
        `${SDK}: \`Backend.compose\` takes \`{ text, visibility, images, language, replyTo }\`; for atproto \`replyTo\` becomes \`root\` and \`parent\` references (\`uri\` and \`cid\`) read from the post being answered. \`capabilities.visibilities == [.public]\` removes the menu; \`counting == .graphemes\` picks \`String.count\`-style counting (Swift's \`Character\` is a grapheme cluster).`,
        "Risk: Facets. Links and mentions in an atproto post are byte ranges (UTF-8) in the text, built when the post is sent; a link typed in the editor must be turned into a facet and a mention resolved to a DID first. In SwiftUI the editor stays plain text and `FediTapKit` detects links and mentions with `NSDataDetector` and a handle resolver on send; hashtags too.",
      ],
    },
    {
      id: "write-both",
      title: "One post, Mastodon and Bluesky",
      set: (w) => {
        three(w);
        inApp(w, "open");
        w.newPost();
        w.appDraft.from = ["mira", "mira-bsky"];
        w.appDraft.text = "The first beans are in at the allotment. Notes on what worked, with photos, at https://field.example/2026/saving-seed-in-autumn";
      },
      next: "Tap Post",
      advanceWhen: (w) => !!w.appDraft.results,
      notes: [
        "UX: Posting to a Fediverse and a Bluesky account is the From row of F15, nothing new: tap From, tick two accounts. Visibility narrows to what both support, which is Public only, so the menu goes away and the note under the From row says why. Images go to both (up to four, each with its description), where an account can’t take them it is said in the same note.",
        "UX: One text, the strictest rules: the counter counts each account’s own way against the smallest limit and names the account that sets it: “n of 300, Bluesky” (a link counts 23 on Mastodon and its full length on Bluesky; every grapheme counts as one).",
        `${SDK}: the result list is per account (Posted, Failed with Try Again); a partial failure keeps the draft for the failed accounts only. Facets for the link and any mention are built per account when sending, from the same text; language (\`langs\`) and alt text carry over.`,
        "Q: Text over 300 graphemes could become a thread on Bluesky; the web app lists it as later, so it is not in 1.0 and the post is simply blocked with the count in red.",
      ],
    },
    {
      id: "too-long",
      title: "Over Bluesky’s limit",
      set: (w) => {
        three(w);
        inApp(w, "open");
        w.newPost();
        w.appDraft.from = ["mira", "mira-bsky"];
        w.appDraft.text = "The first beans are in at the allotment, and the tomatoes are not far behind. ".repeat(4);
      },
      next: "(shorten the text to post)",
      notes: [
        "UX: The limit is the strictest of the chosen accounts and the counter names it. Post stays disabled until the text fits; remove Bluesky in From to post it to Mastodon alone (500).",
      ],
    },
    {
      id: "posted",
      title: "Posted to both",
      set: (w) => {
        three(w);
        inApp(w, "open");
        w.newPost();
        w.appDraft.from = ["mira", "mira-bsky"];
        w.appDraft.text = "The first beans are in at the allotment.";
        w.appDraft.results = [
          { accountId: "mira", state: "posted" },
          { accountId: "mira-bsky", state: "posted" },
        ];
      },
      next: "Tap Done",
      advanceWhen: (w) => w.ui.app.sheet === null,
      notes: [
        "UX: One result per account, with Posted and a check; Done takes Post’s place in the navigation bar. The posts show in Recent.",
        `${SDK}: the Bluesky post is a record in \`app.bsky.feed.post\`; its web link (\`bsky.app/profile/<handle>/post/<rkey>\`) is what Recent opens.`,
      ],
    },
  ],
};
