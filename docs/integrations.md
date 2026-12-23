# Integrations

Which publishers' links open in FediTap, and what each one would need to change. [How discovery should work](discovery.md) says what a page should publish.

Tested on 2026-12-23 against live sites, signed out, in Chromium, with FediTap built from `main` at `a9f76a7`. Links opened with a connected account were not re-tested. Sites change, so reproduce an issue before you report it.

## Editing this list

Other places link to these issues by id, so never delete, rename or reuse one. When an issue is fixed, tick it, add "Done", the date and how you checked, then update the summary. When you report one upstream, add "Reported:" and the link.

## Summary

| Publisher | Link tested | Signed out | Problem |
| --- | --- | --- | --- |
| [WordPress](#wordpress-with-activitypub) with the ActivityPub plugin | post, front page | works | none found |
| [WordPress](#wordpress-with-atmosphere) with the ATmosphere plugin | front page | no published post to test | publication record missing on the test site |
| [Bluesky](#bluesky) | post, profile | works | none found |
| [Leaflet](#leaflet) | post, front page | works | no CORS |
| [Micro.blog](#microblog) (`manton.org`) | post, front page | works | `id` redirects; no discovery link |
| [pckt](#pckt) and [Offprint](#offprint) | posts | author only | no `bskyPostRef`, no CORS |
| [Mastodon](#mastodon) (`mastodon.social`) | post, profile | does not open | no CORS |
| [Ghost](#ghost) | post, front page | does not open | no discovery link, no CORS |
| [GreenGale](#greengale) | post, `hyl.st` front page | does not open | no CORS on the post, publication address mismatch |

"Works" means the link opens its post or profile. Following and reacting need an account.

## WordPress with ActivityPub

Works with the ActivityPub plugin. On `https://kaspars.net/blog/activitypub-and-webmentions`, the address answers with ActivityPub, the head and the `Link` header name the object, and both allow any origin.

### Known issues

None found.

## WordPress with ATmosphere

[ATmosphere](https://wordpress.org/plugins/atmosphere/) publishes a WordPress site to atproto. From its source (read 2026-12-23, not tested with a published post), a page is resolved like this:

| Page | The plugin adds | FediTap opens |
| --- | --- | --- |
| A post already published to atproto | `link rel="site.standard.document"`, `at:canonical` (the document) and `at:alternate` (the publication, and the Bluesky post if there is one) | the Bluesky post, else the author |
| A post not published there | nothing for atproto | nothing on atproto |
| Front page | `link rel="site.standard.publication"` and `at:canonical` (the publication) | the publishing account |

It also serves `/.well-known/atproto-did` and `/.well-known/site.standard.publication`. The document record's `site` is the publication, and `path` is the permalink's path. The Bluesky post is optional, site-wide or per post. A long post can become a thread; which post the tags name then was not confirmed. The plugin's document code sets no `bskyPostRef`, so readers need `at:alternate` to find the post.

With the ActivityPub plugin on the same site, FediTap opens the ActivityPub post first.

### Known issues

- [ ] <a id="atmosphere-missing-publication"></a>[`atmosphere-missing-publication`](#atmosphere-missing-publication) **The site names a publication record that doesn't exist.** Seen on `kaspars.net` with ATmosphere 2.6.2: the front page and `.well-known` name it, the account's server answers `RecordNotFound`, and it holds no documents. The cause is unknown; check the plugin's connection and publish again.

### Reproduce

```sh
curl -sS https://kaspars.net/.well-known/site.standard.publication
did=did:plc:fd7xarjj37v5axbxczpgqj5c
pds=$(curl -sS "https://plc.directory/$did" | jq -r '.service[0].serviceEndpoint')
curl -sS "$pds/xrpc/com.atproto.repo.getRecord?repo=$did&collection=site.standard.publication&rkey=3mqvlvldcxas4"
```

## Bluesky

Works. `https://bsky.app/profile/bsky.app` and its posts are read from Bluesky's public API, not from the web page.

### Known issues

None found.

## Mastodon

Does not open. `https://mastodon.social/@Gargron/117834334795873919` names its object in the head and the `Link` header, and answers with ActivityPub, but a browser may not read either. The author's actor also refuses unsigned requests (401). With an account, your server fetches the post instead.

### Known issues

- [ ] <a id="mastodon-cors"></a>[`mastodon-cors`](#mastodon-cors) **Public posts send no CORS header.** Allow cross-origin reads of public posts. Servers that require signed requests (authorized fetch) would still block browser apps.

### Reproduce

```sh
for u in https://mastodon.social/@Gargron/117834334795873919 https://mastodon.social/users/Gargron; do
  curl -sS -D- -o /dev/null -H 'Origin: https://kasparsd.github.io' -H 'Accept: application/activity+json' "$u" | grep -iE '^(HTTP|access-control)'
done
```

## Ghost

The post and front page do not open. The post's ActivityPub article does:

`https://joshuawold.com/.ghost/activitypub/article/21235407-7047-46bf-b99d-4606d6b3de14`

Tested on `joshuawold.com`, Ghost 6.84 with ActivityPub on.

### Known issues

- [ ] <a id="ghost-discovery-link"></a>[`ghost-discovery-link`](#ghost-discovery-link) **Post pages don't point to their ActivityPub article.** Add `<link rel="alternate" type="application/activity+json" href="…article id…">` to the head, or answer ActivityPub requests at the post address.
- [ ] <a id="ghost-cors"></a>[`ghost-cors`](#ghost-cors) **Post pages send no CORS header.** Send `Access-Control-Allow-Origin: *`.
- [ ] <a id="ghost-url-link"></a>[`ghost-url-link`](#ghost-url-link) **The article's `url` is a plain string.** The draft asks for a `Link` with `mediaType: "text/html"`. Minor.
- [ ] <a id="ghost-mastodon-search"></a>[`ghost-mastodon-search`](#ghost-mastodon-search) **One Mastodon server did not find the article by its `id`.** The cause is unknown and may not be Ghost's. WordPress resolved the same address, and `mastodon.social` lists the article under `@joshua@joshuawold.com`.

### Reproduce

1. [Check the post](discovery.md#check-a-link). The head names no ActivityPub object, both `Accept` headers get `200 text/html`, and there is no CORS header.
2. Find the article in the author's outbox:

```sh
s=https://joshuawold.com
curl -sS "$s/.well-known/webfinger?resource=acct:joshua@joshuawold.com" | jq .
first=$(curl -sS -H 'Accept: application/activity+json' "$s/.ghost/activitypub/outbox/index" | jq -r .first)
curl -sS -H 'Accept: application/activity+json' "$first" | jq '.orderedItems[0].object | {id, type, url}'
```

3. The `id` it prints answers with ActivityPub. Its `url` is the post.
4. A WordPress server with the ActivityPub plugin fails on the post address (502) and fetches the article `id`.

## Micro.blog

The post and front page of `www.manton.org` open signed out. The post comes from ActivityPub, the front page from the site's Bluesky account. A WordPress server could not fetch the post by either host name (502). Other Micro.blog sites may differ.

FediTap manages signed out because it sends a plain `Accept`, which needs no preflight, and accepts the `manton.org` id for the `www` page ([evidence](checkpoints/2026-12-17-signed-out-preview.md)).

### Known issues

- [ ] <a id="microblog-id-redirect"></a>[`microblog-id-redirect`](#microblog-id-redirect) **An object's `id` redirects to another host.** Serve it at its `id`, or use the `www` address as the `id`. This probably explains the WordPress failure: the plugin's code accepts a document only under its own `id`. I did not trace it on the server. Reported: [microdotblog/issues#270](https://github.com/microdotblog/issues/issues/270).
- [ ] <a id="microblog-discovery-link"></a>[`microblog-discovery-link`](#microblog-discovery-link) **Post pages name no ActivityPub object.** Add the `rel="alternate"` link.
- [ ] <a id="microblog-preflight"></a>[`microblog-preflight`](#microblog-preflight) **`OPTIONS` preflights are refused.** Answer them with CORS headers.
- [ ] <a id="microblog-document-link"></a>[`microblog-document-link`](#microblog-document-link) **Post pages name no `site.standard.document`.** Add the link.

### Reproduce

1. `manton.org` redirects to `www.manton.org`, and the document there still has a `manton.org` id:

```sh
u=manton.org/2026/12/15/heres-how-i-think-about.html
curl -sSI -H 'Accept: application/activity+json' "https://$u" | grep -iE '^(HTTP|location)'
curl -sS -H 'Accept: application/activity+json' "https://www.$u" | jq '{id, url}'
```

2. The post's head names a `site.standard.publication` but no ActivityPub object and no document.
3. A preflight gets 404:

```sh
curl -sSI -X OPTIONS -H 'Origin: https://kasparsd.github.io' -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: accept' "https://www.$u" | grep -iE '^(HTTP|access-control)'
```

## Leaflet

The post opens its Bluesky post, and the front page opens the publishing account. FediTap needs the [card service](#card-service) for both, because it can't read the page. The post offers no ActivityPub object.

### Known issues

- [ ] <a id="leaflet-cors"></a>[`leaflet-cors`](#leaflet-cors) **Post pages send no CORS header.** Send `Access-Control-Allow-Origin: *`.

### Reproduce

1. Run [Check a link](discovery.md#check-a-link) on `https://lab.leaflet.pub/3n4nv7rfwbs2l`. The response has no `Access-Control-Allow-Origin`.

## pckt

A post opens its author with a notice, and the front page opens the publishing account. Ten documents sampled on 2026-12-22 had no `bskyPostRef`. No ActivityPub object was offered.

### Known issues

- [ ] <a id="pckt-cors"></a>[`pckt-cors`](#pckt-cors) **Post pages send no CORS header.** Send `Access-Control-Allow-Origin: *`.
- [ ] <a id="pckt-post-ref"></a>[`pckt-post-ref`](#pckt-post-ref) **Documents have no `bskyPostRef`.** Set it when a post is shared to Bluesky.

### Reproduce

1. Run [Check a link](discovery.md#check-a-link) on `https://moon-and-baboon.pckt.blog/your-dawn-98gus7z`. The response has no `Access-Control-Allow-Origin`.
2. [Read the record](discovery.md#check-a-link) named by the page's `site.standard.document` link. It has no `bskyPostRef`.

## Offprint

A post opens its author with a notice, and the front page opens the publishing account. Fifteen documents sampled on 2026-12-22 had no `bskyPostRef`. No ActivityPub object was offered.

### Known issues

- [ ] <a id="offprint-cors"></a>[`offprint-cors`](#offprint-cors) **Post pages send no CORS header.** Send `Access-Control-Allow-Origin: *`.
- [ ] <a id="offprint-post-ref"></a>[`offprint-post-ref`](#offprint-post-ref) **Documents have no `bskyPostRef`.** Set it when a post is shared to Bluesky.

### Reproduce

1. Run [Check a link](discovery.md#check-a-link) on `https://news.offprint.app/a/3mhwzjidibf23-offprint-the-open-beta`. The response has no `Access-Control-Allow-Origin`.
2. [Read the record](discovery.md#check-a-link) named by the page's `site.standard.document` link. It has no `bskyPostRef`.

## GreenGale

Neither `https://greengale.app/greengale.app/3mhikwe7hyt2h` nor `https://greengale.app/hyl.st` opens. Six documents sampled on 2026-12-22 had no `bskyPostRef`. No ActivityPub object was offered.

### Known issues

- [ ] <a id="greengale-cors"></a>[`greengale-cors`](#greengale-cors) **The tested post page sends no CORS header.** Send `Access-Control-Allow-Origin: *`.
- [ ] <a id="greengale-publication-url"></a>[`greengale-publication-url`](#greengale-publication-url) **A publication's `url` is on another domain than its posts.** Make them match. Only this publication was checked.
- [ ] <a id="greengale-front-page"></a>[`greengale-front-page`](#greengale-front-page) **`hyl.st` names no record in its served HTML.** Name the publication in the head.
- [ ] <a id="greengale-post-ref"></a>[`greengale-post-ref`](#greengale-post-ref) **Documents have no `bskyPostRef`.** Set it when a post is shared to Bluesky.

### Reproduce

1. The post page has no CORS header. `https://greengale.app/hyl.st` has one.
2. The HTML of `hyl.st` names no record.
3. The post's publication has the `url` `https://blento.app/greengale.app`. `url` plus `path` is therefore not the post's address, so FediTap rejects the record. The domain's `.well-known` file names the same publication.

```sh
did=did:plc:purpkfw7haimc4zu5a57slza
pds=$(curl -sS "https://plc.directory/$did" | jq -r '.service[0].serviceEndpoint')
curl -sS "$pds/xrpc/com.atproto.repo.getRecord?repo=$did&collection=site.standard.publication&rkey=3mhi33vidg2sv" | jq .value.url
```

## Card service

When a page can't be read, FediTap asks Bluesky's card service what it names. The service is undocumented, and it learns the whole link ([privacy](../README.md)).

```sh
curl -sS "https://cardyb.bsky.app/v1/extract?url=$u" | jq '{error, at_tags, associated_refs}'
```

## Not tested

WhiteWind, which has its own `com.whtwnd.blog.entry` records, and a post published by ATmosphere.
