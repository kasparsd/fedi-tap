# Integrations: what works and where the gaps are

Checked on 2026-12-23 against the live sites, with FediTap built from `main` at `a9f76a7`, **signed out**, in Chromium. Opening links with a connected account was not re-tested against live sites here. Sites change, so re-run the steps before reporting anything upstream.

This is the canonical list of gaps, meant to be linked to. Every gap has a permanent id, such as [`#ghost-discovery-link`](#ghost-discovery-link). Never delete, rename or reuse one. When a gap is fixed, tick its box, add "Done" with the date and how it was checked, and update the summary. When a gap is reported upstream, add "Reported:" with a link to the issue at the end of its line. What a site should publish is in [how discovery should work](discovery.md).

## Summary

| Publisher | Link tested | Signed out | Gap |
| --- | --- | --- | --- |
| [WordPress](#wordpress) with the ActivityPub plugin | post, front page | works | none for opening |
| [Bluesky](#bluesky) | post, profile | works | none for opening |
| [Leaflet](#leaflet) | post, front page | works | no CORS |
| [Micro.blog](#microblog) (`manton.org`) | post, front page | works | `id` redirects; no discovery link |
| [pckt](#pckt) and [Offprint](#offprint) | posts | author only | no `bskyPostRef`, no CORS |
| [Mastodon](#mastodon) (`mastodon.social`) | post, profile | does not open | no CORS |
| [Ghost](#ghost) | post, front page | does not open | no discovery link, no CORS |
| [GreenGale](#greengale) | post, `hyl.st` front page | does not open | no CORS on the post, publication address mismatch |

"Works" means the link opens the post or profile it stands for. The Follow and reaction buttons need an account.

## WordPress

Checked on `https://kaspars.net/blog/activitypub-and-webmentions` and `https://kaspars.net/`. This is what [discovery](discovery.md) asks for: the same address answers with ActivityPub, the head and the `Link` header both name the object, and both allow any origin.

## Bluesky

`https://bsky.app/profile/bsky.app` and one of its posts open from Bluesky's public API. The web pages themselves are not read.

## Mastodon

`https://mastodon.social/@Gargron/117834334795873919` names its object in both the head and the `Link` header, and the same address answers with ActivityPub. It does not open signed out, because neither the page nor the object sends `Access-Control-Allow-Origin`, and the actor document refuses unsigned requests (401). A connected account asks its own server instead, which needs no CORS.

```sh
for u in https://mastodon.social/@Gargron/117834334795873919 https://mastodon.social/users/Gargron; do
  curl -sS -D- -o /dev/null -H 'Origin: https://kasparsd.github.io' -H 'Accept: application/activity+json' "$u" | grep -iE '^(HTTP|access-control)'
done
```

### Gaps

- [ ] <a id="mastodon-cors"></a>[`mastodon-cors`](#mastodon-cors) **Public posts send no CORS header.** Allow cross-origin reads of public posts. A server that requires signed requests (authorized fetch) still can't be previewed by any browser app.

## Ghost

Checked on `joshuawold.com` (Ghost 6.84 with its ActivityPub endpoint).

| Address | Observed in FediTap |
| --- | --- |
| `https://joshuawold.com/the-ui-problem/` (the post) | does not open |
| `https://joshuawold.com/` | does not open |
| `https://joshuawold.com/.ghost/activitypub/article/21235407-7047-46bf-b99d-4606d6b3de14` | opens |

### Reproduce

1. Run [Check a link](discovery.md#check-a-link) on the post. The head names no ActivityPub object, and both `Accept` headers get `200 text/html`. The page sends no `Access-Control-Allow-Origin`.
2. Find the object through the author's outbox:

```sh
s=https://joshuawold.com
curl -sS "$s/.well-known/webfinger?resource=acct:joshua@joshuawold.com" | jq .
first=$(curl -sS -H 'Accept: application/activity+json' "$s/.ghost/activitypub/outbox/index" | jq -r .first)
curl -sS -H 'Accept: application/activity+json' "$first" | jq '.orderedItems[0].object | {id, type, url}'
```

3. The `id` it prints is an `Article` whose `url` is the post. That address answers with ActivityPub and allows FediTap's origin.
4. On a WordPress site with the ActivityPub plugin, `POST /wp-json/activitypub/1.0/proxy` with the post's address fails (502), and with the article's `id` returns the article.

### Gaps

- [ ] <a id="ghost-discovery-link"></a>[`ghost-discovery-link`](#ghost-discovery-link) **Post pages don't point to their ActivityPub object.** Add `<link rel="alternate" type="application/activity+json" href="…article id…">` to the head, or answer ActivityPub requests at the post's address.
- [ ] <a id="ghost-cors"></a>[`ghost-cors`](#ghost-cors) **Post pages send no CORS header.** Send `Access-Control-Allow-Origin: *`. Without it the discovery link helps servers but not browser apps.
- [ ] <a id="ghost-url-link"></a>[`ghost-url-link`](#ghost-url-link) **The article's `url` is a plain string.** The draft asks for a `Link` with `mediaType: "text/html"`. Minor.
- [ ] <a id="ghost-mastodon-search"></a>[`ghost-mastodon-search`](#ghost-mastodon-search) **One Mastodon server did not resolve the article's `id` in search.** Cause unknown, so it may not be Ghost's: the same address resolved through WordPress, and `mastodon.social` lists the article under `@joshua@joshuawold.com`.

## Micro.blog

Checked on `manton.org`, a custom domain on Micro.blog. Other Micro.blog sites may be set up differently.

| Address | Observed in FediTap |
| --- | --- |
| `https://www.manton.org/2026/12/15/heres-how-i-think-about.html` | opens signed out, from ActivityPub |
| `https://www.manton.org/` | opens signed out, the Bluesky account that publishes the site |

On a WordPress server, the ActivityPub plugin's proxy could not fetch the post by either host name (502).

### Reproduce

1. The object's `id` is on `manton.org`, but `manton.org` redirects to `www.manton.org`, which serves a document that still says `manton.org`:

```sh
u=manton.org/2026/12/15/heres-how-i-think-about.html
curl -sSI -H 'Accept: application/activity+json' "https://$u" | grep -iE '^(HTTP|location)'
curl -sS -H 'Accept: application/activity+json' "https://www.$u" | jq '{id, url}'
```

2. The page names no ActivityPub object in its head. It names only the `site.standard.publication`, no document.
3. A preflight is refused (404), so a browser can't send the `profile` form of `Accept`:

```sh
curl -sSI -X OPTIONS -H 'Origin: https://kasparsd.github.io' -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: accept' "https://www.$u" | grep -iE '^(HTTP|access-control)'
```

### Gaps

- [ ] <a id="microblog-id-redirect"></a>[`microblog-id-redirect`](#microblog-id-redirect) **An object's `id` redirects to another host.** Serve each object at its `id` without redirecting, or use the `www` address as the `id`. This is the likely reason for the WordPress failure: the plugin accepts a document only under its own `id` (inferred from its code, not traced on the server). Reported: [microdotblog/issues#270](https://github.com/microdotblog/issues/issues/270).
- [ ] <a id="microblog-discovery-link"></a>[`microblog-discovery-link`](#microblog-discovery-link) **Post pages name no ActivityPub object.** Add the `rel="alternate"` link.
- [ ] <a id="microblog-preflight"></a>[`microblog-preflight`](#microblog-preflight) **`OPTIONS` preflights are refused.** Answer them with CORS headers.
- [ ] <a id="microblog-document-link"></a>[`microblog-document-link`](#microblog-document-link) **Post pages name no `site.standard.document`.** Add the link.

### FediTap's side

FediTap sends the plain `Accept: application/activity+json`, which needs no preflight, and accepts the `manton.org` name for the `www` page because the object's `url` names it ([evidence](checkpoints/2026-12-17-signed-out-preview.md)). With an account, the account's server has to fetch the object itself, so the redirect above still matters.

## Leaflet

Checked on `https://lab.leaflet.pub/3n4nv7rfwbs2l`. It offered no ActivityPub object. The page sends no CORS header, so FediTap asks Bluesky's [card service](#card-service) what it names; its document has a `bskyPostRef`, so the Bluesky post opens. The front page opens the publishing account.

### Gaps

- [ ] <a id="leaflet-cors"></a>[`leaflet-cors`](#leaflet-cors) **Post pages send no CORS header.** Send `Access-Control-Allow-Origin: *`, so no third party is needed to find out what a page is.

## pckt

Checked on `https://moon-and-baboon.pckt.blog/your-dawn-98gus7z`. It offered no ActivityPub object. Its document has no `bskyPostRef`, so FediTap opens the author with a notice; ten sampled documents (2026-12-22) had none. The front page opens the publishing account. To check `bskyPostRef`, read the document record named by the page's `site.standard.document` link ([how](discovery.md#check-a-link)).

### Gaps

- [ ] <a id="pckt-cors"></a>[`pckt-cors`](#pckt-cors) **Post pages send no CORS header.** Send `Access-Control-Allow-Origin: *`.
- [ ] <a id="pckt-post-ref"></a>[`pckt-post-ref`](#pckt-post-ref) **Documents have no `bskyPostRef`.** Set it when the post is shared to Bluesky.

## Offprint

Checked on `https://news.offprint.app/a/3mhwzjidibf23-offprint-the-open-beta`. It offered no ActivityPub object. Its document has no `bskyPostRef`, so FediTap opens the author with a notice; fifteen sampled documents (2026-12-22) had none. The front page opens the publishing account. To check `bskyPostRef`, read the document record named by the page's `site.standard.document` link ([how](discovery.md#check-a-link)).

### Gaps

- [ ] <a id="offprint-cors"></a>[`offprint-cors`](#offprint-cors) **Post pages send no CORS header.** Send `Access-Control-Allow-Origin: *`.
- [ ] <a id="offprint-post-ref"></a>[`offprint-post-ref`](#offprint-post-ref) **Documents have no `bskyPostRef`.** Set it when the post is shared to Bluesky.

## GreenGale

Checked on `https://greengale.app/greengale.app/3mhikwe7hyt2h` and `https://greengale.app/hyl.st`. Neither opens. The post offered no ActivityPub object, and six sampled documents (2026-12-22) had no `bskyPostRef`.

### Reproduce

1. The post page sends no CORS header, although `https://greengale.app/hyl.st` does.
2. The HTML served for `https://greengale.app/hyl.st` names no record.
3. The tested post's document belongs to a publication whose `url` is `https://blento.app/greengale.app`, so `url` plus `path` is not the page's address and the claim can't be verified. FediTap rejects it for that reason. The domain's `.well-known` endpoint names the same publication.

```sh
did=did:plc:purpkfw7haimc4zu5a57slza
pds=$(curl -sS "https://plc.directory/$did" | jq -r '.service[0].serviceEndpoint')
curl -sS "$pds/xrpc/com.atproto.repo.getRecord?repo=$did&collection=site.standard.publication&rkey=3mhi33vidg2sv" | jq .value.url
```

### Gaps

- [ ] <a id="greengale-cors"></a>[`greengale-cors`](#greengale-cors) **The tested post page sends no CORS header.** Send `Access-Control-Allow-Origin: *`.
- [ ] <a id="greengale-publication-url"></a>[`greengale-publication-url`](#greengale-publication-url) **A publication's `url` is on another domain than its posts.** Make it match. Only this one publication was checked.
- [ ] <a id="greengale-front-page"></a>[`greengale-front-page`](#greengale-front-page) **`hyl.st`'s served HTML names no record.** Name the publication in the head.
- [ ] <a id="greengale-post-ref"></a>[`greengale-post-ref`](#greengale-post-ref) **Documents have no `bskyPostRef`.** Set it when the post is shared to Bluesky.

## Card service

Where the page can't be read, FediTap asks Bluesky's card service, which is undocumented and learns the whole link (see "Privacy and security" in the [README](../README.md)):

```sh
curl -sS "https://cardyb.bsky.app/v1/extract?url=$u" | jq '{error, at_tags, associated_refs}'
```

## Not tested

WhiteWind (which uses its own `com.whtwnd.blog.entry` records) and WordPress with the ATmosphere plugin were not tested against live sites.
