# ⁂tap

[![CI](https://github.com/kasparsd/fedi-tap/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/kasparsd/fedi-tap/actions/workflows/ci.yml)
[![Pages](https://github.com/kasparsd/fedi-tap/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/kasparsd/fedi-tap/actions/workflows/pages.yml)

Like, repost, bookmark, reply to or follow a Fediverse post or profile from your own account, or write a new post, without leaving the page you found it on.

FediTap is a small static web app. Open it in a browser, connect your account, paste a link and choose an action. On iPhone, iPad and Mac an Apple Shortcut adds FediTap to the share sheet, so sharing a link from any app opens FediTap with the link filled in.

**Use it:** <https://kasparsd.github.io/fedi-tap/>

## How it looks

Share a link from any app, choose **Open in Fediverse**, and FediTap opens with the link already loaded, ready to like, repost, reply or follow from your own account. You don't copy the link or switch apps to find the post.

| 1. Share | 2. Connect once | 3. Choose | 4. Reply | 5. Done |
|:---:|:---:|:---:|:---:|:---:|
| <img src="docs/images/share-sheet.jpg" width="170" alt="Safari's share sheet on a blog post, with Open in Fediverse next to Copy"> | <img src="docs/images/connect.png" width="170" alt="FediTap opened with the shared link and a field to connect an account"> | <img src="docs/images/actions.png" width="170" alt="The post with its author and the Like, Repost, Reply and Follow buttons"> | <img src="docs/images/reply.png" width="170" alt="The reply form under the post: a writing box headed Your reply, Visibility, Language and the Post button"> | <img src="docs/images/done.png" width="170" alt="The post with Like turned to Liked, and a note saying it was liked as your account"> |

1. In the share sheet of any app (Safari here), choose **Open in Fediverse**. To keep it in the top row, scroll the sheet to **Edit Actions** and add Open in Fediverse to Favorites.
2. The first time, connect your account: enter your server (such as `example.com`; popular ones are suggested) or your full address. FediTap keeps the link while you approve access on your own server, then opens it.
3. The post appears under the **React** tab with its author and four buttons, and nothing is sent until you press one.
4. Reply opens a writing box under the buttons, with who can see the reply and its language below it.
5. Each action confirms what happened and as which account.

To write a new post instead, open the **Post** tab: write, add or paste up to four images with a description each, choose the visibility and a language, and post. The length is counted under the text.

<img src="docs/images/post.png" width="170" alt="The Post tab: a writing box holding the text, an image with its description, Add more images and the character count, then Visibility, Language and the Post button">

iOS asks once whether the Shortcut may send the link to the page, and shows the page's address. Choose **Allow Once**, or **Always Allow** to stop being asked.

<img src="docs/images/permission.jpg" width="170" alt="The iOS prompt: allow Open in Fediverse to send 1 Safari item to kasparsd.github.io">

The screenshots are an iPhone in dark mode. The share sheet and the prompt come from the iOS Simulator with the published Shortcut, and the FediTap screens from the current page in Chromium. The accounts are made-up ones on the local mock server (a WordPress-style account for the first four screens and a Mastodon-API account for the Post screen), and the shared post is a public blog post. [docs/development.md](docs/development.md#screenshots-for-the-readme) says how to repeat them.

## What it does

- **Like, Repost and Follow** are toggles. Each shows its done state (Liked, Reposted, Follow requested) and offers **Undo**.
- **Two tabs, React and Post.** React takes a link and acts on what it opens. Post writes a new post and takes no link. A shared link opens React; the home-screen shortcut **Write a post** opens Post.
- **Reply** opens a writing box under the buttons. Its visibility starts as narrow as the post's or your account's setting, whichever is narrower, and can't be made wider than the post's. The author is mentioned. A failed send keeps your draft, and drafts survive a reload. On servers that state a limit (Mastodon, GoToSocial, Pleroma, Akkoma) the counter shows how much of it you have used, images of a kind the server doesn't take are refused, and one that is too large can be resized.
- **Bookmark** is a toggle on servers with the Mastodon API (Mastodon, GoToSocial, Pleroma, Akkoma). Bookmarks are private and not part of ActivityPub, so WordPress accounts don't show it.
- **Post** writes a new post. Choose the **visibility** (Public at first, then what you last posted with), a **language** (none unless you pick one), and on Mastodon-API servers add up to four **images**, each with a description. Replies take a language and images too. A link that isn't a Fediverse post (a blog article, say) offers **Write a post with this link**.
- **Posts and profiles.** A post link shows the post with its author. A profile link offers Follow and lets you write a post with an optional mention.
- **Several accounts.** Connect as many as you like. Every account has its own row of actions under the post, so you can like from one and reply from another without switching, and the Post tab writes to all of them at once, with a box for each, the same words by default, and handles you can swap for any account. Removing an account (under Settings) clears it from this browser only.
- **Installable.** Add it to the Home Screen on iOS and Android. It keeps its own sign-in, separate from the browser.

## Supported servers

| Server | How FediTap connects |
|---|---|
| Mastodon, GoToSocial, Pleroma, Akkoma | Mastodon API. FediTap registers itself as an app on your server the first time you connect |
| Pixelfed | Mastodon API, best effort (like, reply and follow) |
| WordPress with the ActivityPub plugin 9.4 or later | Client-to-server ActivityPub. Enable **ActivityPub API** under **Settings › ActivityPub › Advanced** |
| Other servers with an ActivityPub client API | The [Social API Basic Profile](https://swicg.github.io/activitypub-api/basicprofile) with OAuth and PKCE |
| Bluesky and other atproto servers | atproto OAuth (PKCE, PAR and DPoP) from your handle (`@you.bsky.social`). Like, repost, follow, replies and new posts work (public, 300 characters, links, mentions and hashtags, up to four images with descriptions, a language). A blog post published to Bluesky by the WordPress ATmosphere plugin opens as its Bluesky post. A page the browser can't read is looked up through Bluesky's link card service ([what that sends](#privacy-and-security)) |

**Nostr** links can be viewed but not acted on: `nostr:` links, `npub`, `nevent` and similar codes, and pages of web clients such as `njump.me` and `primal.net` show the post or profile, read from public relays. There is no Nostr sign-in yet.

Lemmy and Misskey use different APIs and are not supported. FediTap picks the backend itself: a handle that is certainly Bluesky's (`@you.bsky.social`, or a `did:`) signs in through atproto; anything else looks for the ActivityPub client API first, then for a Mastodon-compatible `/api/v1/instance`, and a bare name that is no server of either kind is tried as a Bluesky handle.

## Connect and use

1. Open FediTap and enter your handle (`@you@example.social`) or a link to your profile. Approve access on your home server.
2. Paste a link into the link field (or choose **Paste** there) and it opens at once; a typed link opens with **Load**. Then choose an action.
3. On iPhone, iPad or Mac, choose **Add Apple Shortcut**, open the file in Shortcuts and add it. Share a Fediverse link to **Open in Fediverse** to open the page with the link filled in.
4. On Android, install the app from your browser's menu (**Install app** or **Add to Home screen**). Then share a Fediverse link to **⁂tap** from the share sheet, and long-press the home-screen icon for **Paste a link** or **Write a post**. Sharing works in Chrome, Edge, Brave and Samsung Internet; Firefox for Android doesn't reliably support it.
5. In a desktop browser such as Chrome or Firefox, choose **Open Fediverse links in this browser** to register ⁂tap for `web+activitypub:`, `web+follow:`, `web+reply:` and `web+share:` links. The address follows without its `https://` (`web+follow:example.social/@alice`).

## Privacy and security

- Accounts and tokens live in your browser's local storage and are sent only to your own server. There is no FediTap backend.
- Drafts you are writing (the words, not the images) are kept in this browser's local storage, so a reload loses nothing; they are cleared when you send them, and when you remove your last account or reset FediTap's data.
- The only remote pictures the page loads are your connected accounts' own photos, from the servers that host them.
- **Some links are sent to Bluesky.** To find the Bluesky post behind a web page, FediTap reads the page from your browser. When the browser can't (most often because the site sends no `Access-Control-Allow-Origin` header), and nothing else could open the link, FediTap asks Bluesky's link card service, `cardyb.bsky.app`, to read it. Opening **Traces**, then **Discovery of this link**, asks it about such a page even when something else did open the link. Bluesky then receives the whole link, with any query string, along with your IP address and the address of the FediTap site you are using. This happens whatever your account is, and with no account too: a shared link is previewed as soon as it opens. Don't open private or secret links (password resets, unlisted documents with a key in the address) in FediTap. The service is what Bluesky uses for its own link cards and isn't a documented API, so it may change or stop working.
- **Opening a Nostr link contacts relays.** FediTap asks `relay.damus.io`, `nos.lol`, `relay.primal.net`, `purplepag.es`, up to three relays named in the link, and if needed the author’s own relays. Each sees your IP address and what you looked up. A link’s author chooses the relays it names, and a shared link is previewed as soon as it opens.
- The shortcut sends only the shared link, in the page address, and never receives credentials.
- **Traces** keep a record of the page's requests in memory, shown only on your screen and gone when the page closes. **Copy report** and **Copy as curl** leave tokens out. A request you copy yourself can hold your own words or addresses, so read it before you paste it.
- Remote text is shown as plain text; HTML from servers is never rendered. A strict Content Security Policy forbids inline code and requires Trusted Types. The page draws nothing when another page frames it.
- Sign-in uses OAuth with PKCE and saves whichever account your server signs in, and when you reconnect an account it checks that it is the same one. To end access completely, also revoke FediTap in your server's settings.

## Develop

```bash
npm install
npm run dev        # https://localhost:8443/_dev/ with a mock server, no real account needed
npm run validate   # lint, svelte-check, unit tests, build and static checks
npm run e2e        # Playwright end-to-end tests (first run: npm run e2e:install)
```

The app is Svelte 5 and Vite, built to a static `dist/` and published to GitHub Pages on every push to `main`. The dev server fakes ActivityPub, Mastodon API and OAuth servers, with sample users for each failure path.

Details are in [docs/development.md](docs/development.md): hosting, backends, the mock server, testing, CORS and the shortcut build. What a page should publish to be found is in [docs/discovery.md](docs/discovery.md), and which publishers work is in [docs/integrations.md](docs/integrations.md). Interface rules are in [docs/ux/components.md](docs/ux/components.md) and dated test evidence is in [docs/checkpoints/](docs/checkpoints/). The same docs are published at [kasparsd.github.io/fedi-tap/docs/](https://kasparsd.github.io/fedi-tap/docs/index.html). [The fediverse manifesto](docs/fediverse-manifest.md), for users and builders, says what this is all for, and [Social Web](https://kasparsd.github.io/fedi-tap/docs/social-web.html) shows how the links work.
