# Publisher compatibility

Why some links don't open, how to reproduce each case, and what the publishing side would have to change. Everything under "Observed" was checked on 2026-12-23 against the live sites, with FediTap built from `main` at `a9f76a7`, signed out, in Chromium. Sites change, so re-run the steps before reporting anything upstream.

## What a web page should publish

### Fediverse (ActivityPub)

[ActivityPub](https://www.w3.org/TR/activitypub/#retrieving-objects) (W3C Recommendation) is about the object's own address, its `id`: a server MUST present the object for `Accept: application/ld+json; profile="https://www.w3.org/ns/activitystreams"` and SHOULD also for `application/activity+json`. It does not say how to get from a web page to that object.

That is covered by [ActivityPub and HTML Discovery](https://swicg.github.io/activitypub-html-discovery/), a **draft** report of the W3C Social Web Incubator Group, not a standard. For a page about a post or profile:

| Level | The page should |
| --- | --- |
| SHOULD | have the same URL as the object's `id` and choose HTML or ActivityPub by the `Accept` header (a `303` to the object is also allowed) |
| SHOULD | name the object in its head: `<link rel="alternate" type="application/activity+json" href="…id…">` |
| SHOULD | send the same as a header: `Link: <…id…>; rel="alternate"; type="application/activity+json"` |
| SHOULD | name its author: `<link rel="author" type="application/activity+json" href="…actor id…">` |
| MAY | add `<meta name="fediverse:creator" content="@user@example.com">` (credits the author, does not identify the page's object) |

The object, in turn, SHOULD name the page in `url`, as a `Link` with `mediaType: "text/html"`.

For a browser app such as FediTap, the responses also need CORS: `Access-Control-Allow-Origin` on the page and on the object. No discovery document asks for this; it is how browsers work. A request with the `profile` form of `Accept` is preceded by an `OPTIONS` preflight, which must succeed too.

### atproto

There is no W3C or IETF standard. [standard.site](https://standard.site/docs/verification/) is a community convention for long-form writing:

- A post page has `<link rel="site.standard.document" href="at://did/site.standard.document/rkey">`.
- The domain serves `/.well-known/site.standard.publication` with the publication's `at://` address (with the publication's path appended when it isn't at the root).
- The publication record's `url` plus the document's `path` is the page's address. This is how a reader checks the claim.
- The document's `bskyPostRef` (optional) names the Bluesky post. Without it there is nothing to like, repost or reply to on Bluesky.

`<meta name="at:canonical">` and `<meta name="at:alternate">` are also in use; I found no specification for them in the standard.site docs. FediTap reads `at:canonical` only when it names a `site.standard.document`, and `at:alternate` only when it names an `app.bsky.feed.post`, because sites differ. CORS matters here too.

## Check a link

```sh
u=https://example.com/a-post
o=https://kasparsd.github.io

# 1. What the page names, and whether a browser may read it
curl -sS -D headers -o page.html -H "Origin: $o" "$u"
grep -iE '^(HTTP|location|link|access-control)' headers
grep -oE '<(link|meta)[^>]*(activity\+json|at://|fediverse:creator|rel="author")[^>]*>' page.html

# 2. Whether the same address answers with ActivityPub
curl -sS -o /dev/null -w '%{http_code} %{content_type} %{redirect_url}\n' -H 'Accept: application/activity+json' "$u"
curl -sS -o /dev/null -w '%{http_code} %{content_type}\n' -H 'Accept: application/ld+json; profile="https://www.w3.org/ns/activitystreams"' "$u"

# 3. atproto verification
curl -sS "$(echo "$u" | cut -d/ -f1-3)/.well-known/site.standard.publication"
```

To read an atproto record, find the author's server and ask it:

```sh
did=did:plc:…; collection=site.standard.document; rkey=…
pds=$(curl -sS "https://plc.directory/$did" | jq -r '.service[0].serviceEndpoint')
curl -sS "$pds/xrpc/com.atproto.repo.getRecord?repo=$did&collection=$collection&rkey=$rkey" | jq .value
```

## Ghost

Checked on `joshuawold.com` (Ghost 6.84 with its ActivityPub endpoint).

| Address | Observed in FediTap |
| --- | --- |
| `https://joshuawold.com/the-ui-problem/` (the post) | does not open |
| `https://joshuawold.com/` | does not open |
| `https://joshuawold.com/.ghost/activitypub/article/21235407-7047-46bf-b99d-4606d6b3de14` | opens |

### Reproduce

1. Run "Check a link" on the post. The head names no ActivityPub object, and both `Accept` headers get `200 text/html`. The page sends no `Access-Control-Allow-Origin`.
2. Find the object through the author's outbox:

```sh
s=https://joshuawold.com
curl -sS "$s/.well-known/webfinger?resource=acct:joshua@joshuawold.com" | jq .
first=$(curl -sS -H 'Accept: application/activity+json' "$s/.ghost/activitypub/outbox/index" | jq -r .first)
curl -sS -H 'Accept: application/activity+json' "$first" | jq '.orderedItems[0].object | {id, type, url}'
```

3. The `id` it prints is an `Article` whose `url` is the post. That address answers with ActivityPub and allows FediTap's origin.
4. On a WordPress site with the ActivityPub plugin, `POST /wp-json/activitypub/1.0/proxy` with the post's address fails (502), and with the article's `id` returns the article.

### Fix (Ghost)

- Add `<link rel="alternate" type="application/activity+json" href="…article id…">` to the post's head, or answer ActivityPub requests at the post's address.
- Allow cross-origin reads of the post page (`Access-Control-Allow-Origin: *`). Without it the link above helps servers but not browser apps.
- Smaller: the article's `url` is a plain string, where the draft asks for a `Link` with `mediaType: "text/html"`.

### Open

One Mastodon server did not resolve the article's `id` in search, although the same address resolved through WordPress. The cause is not known. `mastodon.social` lists the article under `@joshua@joshuawold.com`, so federation by delivery works.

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

### Fix (Micro.blog)

- Serve each object at its `id` without redirecting, or use the `www` address as the `id`. The likely reason for the WordPress failure is that the plugin accepts a document only under its own `id`, which here always redirects (inferred from the plugin's code, not traced on the server).
- Add the `rel="alternate"` link to post pages.
- Answer `OPTIONS` preflights with CORS headers.
- For atproto, add the `site.standard.document` link to post pages.

### FediTap's side

FediTap sends the plain `Accept: application/activity+json`, which needs no preflight, and accepts the `manton.org` name for the `www` page because the object's `url` names it ([evidence](checkpoints/2026-12-17-signed-out-preview.md)). With an account, the account's server has to fetch the object itself, so the redirect above still matters.

## Bluesky (atproto) publishing tools

None of the post pages below offered an ActivityPub object. "Author" means FediTap opens the writer's profile with a notice, because there is no Bluesky post to act on.

| Tool | Tested post | Readable by a browser (CORS) | Document has `bskyPostRef` | In FediTap |
| --- | --- | --- | --- | --- |
| Leaflet | `https://lab.leaflet.pub/3n4nv7rfwbs2l` | no | yes | the Bluesky post |
| pckt | `https://moon-and-baboon.pckt.blog/your-dawn-98gus7z` | no | no | author |
| Offprint | `https://news.offprint.app/a/3mhwzjidibf23-offprint-the-open-beta` | no | no | author |
| GreenGale | `https://greengale.app/greengale.app/3mhikwe7hyt2h` | no | no | does not open |

The front pages of the Leaflet, pckt and Offprint sites open the publishing account. `https://greengale.app/hyl.st` does not open.

Where the page can't be read, FediTap asks Bluesky's card service, which is undocumented and learns the whole link (see "Privacy and security" in the [README](../README.md)):

```sh
curl -sS "https://cardyb.bsky.app/v1/extract?url=$u" | jq '{error, at_tags, associated_refs}'
```

WhiteWind (which uses its own `com.whtwnd.blog.entry` records) and WordPress with the ATmosphere plugin were not tested against live sites.

### All of them

**Fix:** send `Access-Control-Allow-Origin: *` on public pages. Readers then need no third party to find out what a page is.

### Leaflet, pckt, Offprint

`at:alternate` names the publication, not a Bluesky post. That breaks nothing in FediTap, which checks the collection.

**Fix (pckt, Offprint):** set `bskyPostRef` on the document when the post is shared to Bluesky. To reproduce, read the document record named by the page's `site.standard.document` link and look for the field. Ten pckt, fifteen Offprint and six GreenGale documents were sampled on 2026-12-22 and none had it.

### GreenGale

1. The post page sends no CORS header, although `https://greengale.app/hyl.st` does.
2. The HTML served for `https://greengale.app/hyl.st` names no record.
3. The tested post's document belongs to a publication whose `url` is `https://blento.app/greengale.app`, so `url` plus `path` is not the page's address and the claim can't be verified. FediTap rejects it for that reason. The domain's `.well-known` endpoint names the same publication.

```sh
did=did:plc:purpkfw7haimc4zu5a57slza
pds=$(curl -sS "https://plc.directory/$did" | jq -r '.service[0].serviceEndpoint')
curl -sS "$pds/xrpc/com.atproto.repo.getRecord?repo=$did&collection=site.standard.publication&rkey=3mhi33vidg2sv" | jq .value.url
```

**Fix (GreenGale):** make the publication's `url` match where its posts are, set `bskyPostRef`, and allow cross-origin reads of post pages. Only this one publication was checked for the address mismatch.
