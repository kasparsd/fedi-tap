# How discovery should work

A shared link is usually a web page's address. To like, repost or reply, a reader has to get from that page to the object behind it: an ActivityPub object, or an atproto record. This is what a page has to publish for that. Which sites do it is in [integrations](integrations.md).

## Fediverse (ActivityPub)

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

## atproto

There is no W3C or IETF standard. [standard.site](https://standard.site/docs/verification/) is a community convention for long-form writing:

- A post page has `<link rel="site.standard.document" href="at://did/site.standard.document/rkey">`.
- The domain serves `/.well-known/site.standard.publication` with the publication's `at://` address (with the publication's path appended when it isn't at the root).
- The publication record's `url` plus the document's `path` is the page's address. This is how a reader checks the claim.
- The document's `bskyPostRef` (optional) names the Bluesky post. Without it there is nothing to like, repost or reply to on Bluesky.

`<meta name="at:canonical">` and `<meta name="at:alternate">` are also in use; I found no specification for them in the standard.site docs. FediTap reads `at:canonical` only when it names a `site.standard.document`, and `at:alternate` only when it names an `app.bsky.feed.post`, because sites differ. CORS matters here too.

## How FediTap discovers

Without an account, the browser reads the link itself:

1. A link claimed by its address (a `bsky.app` page, an `at://` address) is read from Bluesky's public API.
2. Anything else is asked for with `Accept: application/activity+json`.
3. If that gives a web page, FediTap follows its `rel="alternate"` head link. It does not read the `Link` header.
4. Failing that, it reads the page's atproto head tags. When the browser isn't allowed to read the page, it asks Bluesky's card service what the head names (see "Privacy and security" in the [README](../README.md)).

With a Fediverse account, the account's own server resolves the link, so the page's CORS doesn't matter but its server-to-server behaviour does.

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
