# Integrations

Test results and open issues for each publisher whose links people open in FediTap. [How discovery should work](discovery.md) lists what a page should publish.

Tested on 2026-12-23 against live sites (unless a section says otherwise), signed out, in Chromium, with FediTap built from `main` at `a9f76a7`. Links opened with a connected account were not re-tested. Sites change, so reproduce an issue before you report it.

## Summary

| Publisher | Links tested | Result signed out | Open issues |
| --- | --- | --- | --- |
| [WordPress with ActivityPub](#wordpress-with-activitypub) | post | resolves | none |
| [WordPress with ATmosphere](#wordpress-with-atmosphere) | front page | no published post to test | [`atmosphere-missing-publication`](#atmosphere-missing-publication) |
| [Bluesky](#bluesky) | post, profile | resolves | none |
| [Mastodon](#mastodon) (`mastodon.social`) | post, profile | does not resolve | [`mastodon-cors`](#mastodon-cors) |
| [Ghost](#ghost) | post, front page | does not resolve | [`ghost-discovery-link`](#ghost-discovery-link), [`ghost-cors`](#ghost-cors), [`ghost-url-link`](#ghost-url-link), [`ghost-mastodon-search`](#ghost-mastodon-search) |
| [Micro.blog](#microblog) (`manton.org`) | post, front page | resolves | [`microblog-id-redirect`](#microblog-id-redirect), [`microblog-discovery-link`](#microblog-discovery-link), [`microblog-preflight`](#microblog-preflight), [`microblog-document-link`](#microblog-document-link) |
| [Leaflet](#leaflet) | post, front page | resolves | [`leaflet-cors`](#leaflet-cors) |
| [pckt](#pckt) | post, front page | post resolves to its author, front page resolves | [`pckt-cors`](#pckt-cors), [`pckt-post-ref`](#pckt-post-ref) |
| [Offprint](#offprint) | post, front page | post resolves to its author, front page resolves | [`offprint-cors`](#offprint-cors), [`offprint-post-ref`](#offprint-post-ref) |
| [GreenGale](#greengale) | post, `hyl.st` front page | does not resolve | [`greengale-cors`](#greengale-cors), [`greengale-publication-url`](#greengale-publication-url), [`greengale-front-page`](#greengale-front-page), [`greengale-post-ref`](#greengale-post-ref) |

"Resolves" means FediTap finds and shows the post, or the profile or account behind a front page. Following and reacting need an account.

Each publisher has the same **Works** checklist, for links opened signed out. A ticked item was seen working. Following and reacting with an account were not tested against live sites.

## WordPress with ActivityPub

Checked on 2026-12-23 on a clean install: WordPress 7.2 with [ActivityPub](https://wordpress.org/plugins/activitypub/) 9.6.0, with and without WebFinger 4.2.0.

The plugin has three profile modes. A page below "yes" names its ActivityPub object in the head and the `Link` header, answers with it, and allows any origin. A "no" page does none of these.

| Page | Author profiles only (default, multi-user) | Blog profile only (single-user) | Both |
| --- | --- | --- | --- |
| Post | yes, by its author | yes, by the blog | yes, by its author |
| Author page | yes | no | yes |
| Front page | no | yes, the blog (`Person`) | yes, the blog (`Group`) |
| WebFinger for an author | yes | no `self` link | yes |
| WebFinger for the blog, or the front page address | 404 | yes | yes |

Setting `ACTIVITYPUB_SINGLE_USER_MODE` in `wp-config.php` behaves like "Blog profile only".

### WebFinger plugin

The [WebFinger](https://wordpress.org/plugins/webfinger/) plugin serves `/.well-known/webfinger`. It adds no tags or headers to pages. It also answers for a post address, with links to the post and its author but no ActivityPub object. FediTap does not ask WebFinger about a post or front page link, so the plugin changes nothing about how those resolve. ActivityPub answers WebFinger for its own profiles without it.

FediTap was not run against the clean install. It resolved a post on a live WordPress site with the plugin.

### Works

- [x] A post link resolves to the post
- [ ] The front page or profile link resolves to the account (published as in the table above; not tested in FediTap)
- [x] Browsers can read the post page (CORS)
- [x] The post page names its object or record

### Known issues

None found. A front page with no blog profile has no account to point to.

### Reproduce

On a clean install at `$site` with a post at `/hello/`, in each mode (Settings, ActivityPub):

```sh
for u in "$site/hello/" "$site/" "$site/author/name/"; do
  echo "$u"; curl -sS -D- -o /dev/null -H 'Origin: https://kasparsd.github.io' -H 'Accept: text/html' "$u" | grep -iE '^(HTTP|link|access-control-allow-origin)'
done
```

## WordPress with ATmosphere

[ATmosphere](https://wordpress.org/plugins/atmosphere/) publishes a WordPress site to atproto. This section comes from the plugin's source, read on 2026-12-23. It was not tested with a published post.

| Page | Tags the plugin adds | FediTap resolves it to |
| --- | --- | --- |
| Post published to atproto | `link rel="site.standard.document"`, `at:canonical` (the document), `at:alternate` (the publication, and the Bluesky post if there is one) | the Bluesky post, else the author |
| Post not published to atproto | none for atproto | nothing on atproto |
| Front page | `link rel="site.standard.publication"`, `at:canonical` (the publication) | the publishing account |

- The site also serves `/.well-known/atproto-did` and `/.well-known/site.standard.publication`.
- In the document record, `site` is the publication and `path` is the permalink's path. The plugin's document code sets no `bskyPostRef`, so apps need `at:alternate` to find the Bluesky post.
- The Bluesky post is optional, site-wide or per post. A long post can become a thread. Which post of a thread the tags name was not confirmed.
- If the site also runs the ActivityPub plugin, FediTap resolves to the ActivityPub post first.

### Works

- [ ] A post link resolves to the post (not tested)
- [ ] The front page or profile link resolves to the account (not tested)
- [ ] Browsers can read the post page (CORS) (not tested)
- [ ] The post page names its object or record (expected from the plugin's source, not tested)

### Known issues

- [ ] <a id="atmosphere-missing-publication"></a>[`atmosphere-missing-publication`](#atmosphere-missing-publication) **The site names a publication record that doesn't exist.** Seen on `kaspars.net` with ATmosphere 2.6.2. The front page and `.well-known` name the record, but the account's server answers `RecordNotFound` and holds no documents. The cause is unknown. To try: check the plugin's connection and publish again.

### Reproduce

```sh
curl -sS https://kaspars.net/.well-known/site.standard.publication
did=did:plc:fd7xarjj37v5axbxczpgqj5c
pds=$(curl -sS "https://plc.directory/$did" | jq -r '.service[0].serviceEndpoint')
curl -sS "$pds/xrpc/com.atproto.repo.getRecord?repo=$did&collection=site.standard.publication&rkey=3mqvlvldcxas4"
```

## Bluesky

Tested on `https://bsky.app/profile/bsky.app` and its posts. FediTap reads them from Bluesky's public API and does not load the web page.

### Works

- [x] A post link resolves to the post
- [x] The front page or profile link resolves to the account
- [x] Browsers can read the post page (CORS) (not needed: read from the public API)
- [x] The post page names its object or record (not needed: the address names it)

### Known issues

None found.

## Mastodon

Tested on `https://mastodon.social/@Gargron/117834334795873919`. The post names its object in the head and the `Link` header, and answers with ActivityPub.

### Works

- [ ] A post link resolves to the post
- [ ] The front page or profile link resolves to the account
- [ ] Browsers can read the post page (CORS)
- [x] The post page names its object or record

### Known issues

- [ ] <a id="mastodon-cors"></a>[`mastodon-cors`](#mastodon-cors) **Public posts send no CORS header.** Browser apps can't read the page or its ActivityPub object. Fix: allow cross-origin reads of public posts. The author's actor also refuses unsigned requests (401). Servers that require signed requests (authorized fetch) would still block browser apps after the fix.

### Reproduce

```sh
for u in https://mastodon.social/@Gargron/117834334795873919 https://mastodon.social/users/Gargron; do
  curl -sS -D- -o /dev/null -H 'Origin: https://kasparsd.github.io' -H 'Accept: application/activity+json' "$u" | grep -iE '^(HTTP|access-control)'
done
```

## Ghost

Tested on `joshuawold.com`, Ghost 6.84 with ActivityPub on. The post (`https://joshuawold.com/the-ui-problem/`) and the front page do not resolve. The post's ActivityPub article resolves at its own address:

`https://joshuawold.com/.ghost/activitypub/article/21235407-7047-46bf-b99d-4606d6b3de14`

### Works

- [ ] A post link resolves to the post
- [ ] The front page or profile link resolves to the account
- [ ] Browsers can read the post page (CORS)
- [ ] The post page names its object or record

### Known issues

- [ ] <a id="ghost-discovery-link"></a>[`ghost-discovery-link`](#ghost-discovery-link) **Post pages don't point to their ActivityPub article.** Apps given the post address can't find the article. Fix: add `<link rel="alternate" type="application/activity+json" href="…article id…">` to the head, or answer ActivityPub requests at the post address.
- [ ] <a id="ghost-cors"></a>[`ghost-cors`](#ghost-cors) **Post pages send no CORS header.** Browser apps can't read the page. Fix: send `Access-Control-Allow-Origin: *`.
- [ ] <a id="ghost-url-link"></a>[`ghost-url-link`](#ghost-url-link) **The article's `url` is a plain string.** Minor. The [discovery draft](discovery.md#fediverse-activitypub) asks for a `Link` with `mediaType: "text/html"`.
- [ ] <a id="ghost-mastodon-search"></a>[`ghost-mastodon-search`](#ghost-mastodon-search) **One Mastodon server did not find the article by its `id`.** The cause is unknown and may be outside Ghost. A WordPress server resolved the same address, and `mastodon.social` lists the article under `@joshua@joshuawold.com`.

### Reproduce

1. Run [Check a link](discovery.md#check-a-link) on the post. The head names no ActivityPub object, both `Accept` headers get `200 text/html`, and there is no CORS header.
2. Find the article in the author's outbox:

```sh
s=https://joshuawold.com
curl -sS "$s/.well-known/webfinger?resource=acct:joshua@joshuawold.com" | jq .
first=$(curl -sS -H 'Accept: application/activity+json' "$s/.ghost/activitypub/outbox/index" | jq -r .first)
curl -sS -H 'Accept: application/activity+json' "$first" | jq '.orderedItems[0].object | {id, type, url}'
```

3. Request the printed `id`. It answers with ActivityPub, and its `url` is the post.
4. Open both addresses from a WordPress server with the ActivityPub plugin. The post address fails (502), and the article `id` is fetched.

## Micro.blog

Tested on `www.manton.org`. Other Micro.blog sites may differ. Signed out, FediTap resolves the post through ActivityPub and the front page through the site's Bluesky account. A WordPress server could not fetch the post by either host name (502).

The signed-out post resolves despite the issues below because FediTap sends a plain `Accept`, which needs no preflight, and accepts the `manton.org` id for the `www` page ([evidence](checkpoints/2026-12-17-signed-out-preview.md)).

### Works

- [x] A post link resolves to the post
- [x] The front page or profile link resolves to the account
- [x] Browsers can read the post page (CORS)
- [ ] The post page names its object or record

### Known issues

- [ ] <a id="microblog-id-redirect"></a>[`microblog-id-redirect`](#microblog-id-redirect) **An object's `id` redirects to another host.** The `manton.org` id redirects to `www.manton.org`. Fix: serve the object at its `id`, or use the `www` address as the `id`. This probably explains the WordPress failure, because the plugin's code accepts a document only under its own `id`. The failure was not traced on the server. Reported: [microdotblog/issues#270](https://github.com/microdotblog/issues/issues/270).
- [ ] <a id="microblog-discovery-link"></a>[`microblog-discovery-link`](#microblog-discovery-link) **Post pages name no ActivityPub object.** Fix: add `<link rel="alternate" type="application/activity+json" href="…object id…">` to the head.
- [ ] <a id="microblog-preflight"></a>[`microblog-preflight`](#microblog-preflight) **`OPTIONS` preflights are refused.** They get a 404, so browser apps that send the `profile` form of `Accept` can't read the object. Fix: answer preflights with CORS headers.
- [ ] <a id="microblog-document-link"></a>[`microblog-document-link`](#microblog-document-link) **Post pages name no `site.standard.document`.** The head names only the `site.standard.publication`. Fix: add `<link rel="site.standard.document" href="at://did/site.standard.document/rkey">`.

### Reproduce

1. Request the post at its `manton.org` address. It redirects to `www.manton.org`, and the document there still has a `manton.org` id:

```sh
u=manton.org/2026/12/15/heres-how-i-think-about.html
curl -sSI -H 'Accept: application/activity+json' "https://$u" | grep -iE '^(HTTP|location)'
curl -sS -H 'Accept: application/activity+json' "https://www.$u" | jq '{id, url}'
```

2. Run [Check a link](discovery.md#check-a-link) on the `www` address. The head names a `site.standard.publication` but no ActivityPub object and no document.
3. Send a preflight, with `u` set as in step 1. It gets a 404:

```sh
curl -sSI -X OPTIONS -H 'Origin: https://kasparsd.github.io' -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: accept' "https://www.$u" | grep -iE '^(HTTP|access-control)'
```

## Leaflet

The post resolves to its Bluesky post, and the front page to the publishing account. FediTap finds both through the [card service](#card-service). The post offers no ActivityPub object.

### Works

- [x] A post link resolves to the post (through the card service)
- [x] The front page or profile link resolves to the account (through the card service)
- [ ] Browsers can read the post page (CORS)
- [x] The post page names its object or record

### Known issues

- [ ] <a id="leaflet-cors"></a>[`leaflet-cors`](#leaflet-cors) **Post pages send no CORS header.** Browser apps can't read the page. Fix: send `Access-Control-Allow-Origin: *`.

### Reproduce

Run [Check a link](discovery.md#check-a-link) on `https://lab.leaflet.pub/3n4nv7rfwbs2l`. The response has no `Access-Control-Allow-Origin`.

## pckt

A post resolves to its author with a notice, and the front page to the publishing account. No ActivityPub object was offered.

### Works

- [ ] A post link resolves to the post (resolves to the author)
- [x] The front page or profile link resolves to the account (through the card service)
- [ ] Browsers can read the post page (CORS)
- [x] The post page names its object or record

### Known issues

- [ ] <a id="pckt-cors"></a>[`pckt-cors`](#pckt-cors) **Post pages send no CORS header.** Browser apps can't read the page. Fix: send `Access-Control-Allow-Origin: *`.
- [ ] <a id="pckt-post-ref"></a>[`pckt-post-ref`](#pckt-post-ref) **Documents have no `bskyPostRef`.** Ten documents sampled on 2026-12-22 had none. FediTap can't find the Bluesky post to like, repost or reply to. Fix: set `bskyPostRef` when a post is shared to Bluesky.

### Reproduce

1. Run [Check a link](discovery.md#check-a-link) on `https://moon-and-baboon.pckt.blog/your-dawn-98gus7z`. The response has no `Access-Control-Allow-Origin`.
2. [Read the record](discovery.md#read-an-atproto-record) named by the page's `site.standard.document` link. It has no `bskyPostRef`.

## Offprint

A post resolves to its author with a notice, and the front page to the publishing account. No ActivityPub object was offered.

### Works

- [ ] A post link resolves to the post (resolves to the author)
- [x] The front page or profile link resolves to the account (through the card service)
- [ ] Browsers can read the post page (CORS)
- [x] The post page names its object or record

### Known issues

- [ ] <a id="offprint-cors"></a>[`offprint-cors`](#offprint-cors) **Post pages send no CORS header.** Browser apps can't read the page. Fix: send `Access-Control-Allow-Origin: *`.
- [ ] <a id="offprint-post-ref"></a>[`offprint-post-ref`](#offprint-post-ref) **Documents have no `bskyPostRef`.** Fifteen documents sampled on 2026-12-22 had none. FediTap can't find the Bluesky post to like, repost or reply to. Fix: set `bskyPostRef` when a post is shared to Bluesky.

### Reproduce

1. Run [Check a link](discovery.md#check-a-link) on `https://news.offprint.app/a/3mhwzjidibf23-offprint-the-open-beta`. The response has no `Access-Control-Allow-Origin`.
2. [Read the record](discovery.md#read-an-atproto-record) named by the page's `site.standard.document` link. It has no `bskyPostRef`.

## GreenGale

Tested on the post `https://greengale.app/greengale.app/3mhikwe7hyt2h` and the front page `https://greengale.app/hyl.st`. Neither resolves. No ActivityPub object was offered.

### Works

- [ ] A post link resolves to the post
- [ ] The front page or profile link resolves to the account
- [ ] Browsers can read the post page (CORS)
- [x] The post page names its object or record

### Known issues

- [ ] <a id="greengale-cors"></a>[`greengale-cors`](#greengale-cors) **The tested post page sends no CORS header.** Browser apps can't read the page. Fix: send `Access-Control-Allow-Origin: *`. The `hyl.st` front page already sends the header.
- [ ] <a id="greengale-publication-url"></a>[`greengale-publication-url`](#greengale-publication-url) **A publication's `url` is on another domain than its posts.** The post's publication has the `url` `https://blento.app/greengale.app`, so `url` plus `path` is not the post's address and FediTap rejects the record. The domain's `.well-known` file names the same publication. Only this publication was checked. Fix: make the publication's `url` match the address of its posts.
- [ ] <a id="greengale-front-page"></a>[`greengale-front-page`](#greengale-front-page) **`hyl.st` names no record in its served HTML.** FediTap can't find the publishing account. Fix: add `<link rel="site.standard.publication" href="at://did/site.standard.publication/rkey">` to the head.
- [ ] <a id="greengale-post-ref"></a>[`greengale-post-ref`](#greengale-post-ref) **Documents have no `bskyPostRef`.** Six documents sampled on 2026-12-22 had none. FediTap can't find the Bluesky post to like, repost or reply to. Fix: set `bskyPostRef` when a post is shared to Bluesky.

### Reproduce

1. Run [Check a link](discovery.md#check-a-link) on both addresses. The post has no `Access-Control-Allow-Origin`. The front page has the header, but its HTML names no record.
2. Read the publication's `url`:

```sh
did=did:plc:purpkfw7haimc4zu5a57slza
pds=$(curl -sS "https://plc.directory/$did" | jq -r '.service[0].serviceEndpoint')
curl -sS "$pds/xrpc/com.atproto.repo.getRecord?repo=$did&collection=site.standard.publication&rkey=3mhi33vidg2sv" | jq .value.url
```

## Card service

When the browser can't read a page and nothing else resolved the link, FediTap asks Bluesky's card service what the page names. The service is undocumented and receives the whole link ([privacy](../README.md#privacy-and-security)). To see its answer, set `u` to the page's address:

```sh
curl -sS "https://cardyb.bsky.app/v1/extract?url=$u" | jq '{error, at_tags, associated_refs}'
```

## Not tested

WhiteWind, which has its own `com.whtwnd.blog.entry` records.

## Editing this list

Other places link to these issues by id, so never delete, rename or reuse one.

- When you report an issue upstream, add "Reported:" and the link.
- When an issue is fixed, tick it, add "Done", the date and how you checked, then update the summary.
