# How discovery should work

A shared link is usually a web page's address. To like, repost or reply, a reader has to get from that page to the object behind it: an ActivityPub object, or an atproto record. This is what a page has to publish for that. Which sites do it is in [integrations](integrations.md).

```mermaid
flowchart LR
  link([Shared link: a web page]) --> fedi[ActivityPub object]
  link --> doc[atproto document]
  doc --> post[Bluesky post]
  fedi --> act([Like, repost, reply])
  post --> act
```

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

```mermaid
flowchart LR
  page[HTML page]
  object[ActivityPub object<br>its id]
  actor[Author: actor]
  page -- "SHOULD: same URL,<br>rel=alternate in head<br>and Link header" --> object
  page -- "SHOULD: rel=author" --> actor
  page -. "MAY: fediverse:creator" .-> actor
  object -- "SHOULD: url" --> page
  object -- attributedTo --> actor
```

## atproto

There is no W3C or IETF standard. [standard.site](https://standard.site/docs/verification/) is a community convention for long-form writing:

- A post page has `<link rel="site.standard.document" href="at://did/site.standard.document/rkey">`.
- The domain serves `/.well-known/site.standard.publication` with the publication's `at://` address (with the publication's path appended when it isn't at the root).
- The publication record's `url` plus the document's `path` is the page's address. This is how a reader checks the claim.
- The document's `bskyPostRef` (optional) names the Bluesky post. Without it there is nothing to like, repost or reply to on Bluesky.

`<meta name="at:canonical">` and `<meta name="at:alternate">` are also in use; I found no specification for them in the standard.site docs. FediTap reads `at:canonical` only when it names a `site.standard.document`, and `at:alternate` only when it names an `app.bsky.feed.post`, because sites differ. CORS matters here too.

```mermaid
flowchart LR
  page[HTML page]
  doc[site.standard.document]
  pub[site.standard.publication]
  post[app.bsky.feed.post]
  known["/.well-known/site.standard.publication"]
  page -- "link rel=site.standard.document" --> doc
  doc -- site --> pub
  doc -- "bskyPostRef (optional)" --> post
  known -- at:// address --> pub
  pub -. "url + document path = page address" .-> page
```

Solid lines are references to follow. The dotted line is the check: a record that doesn't lead back to the page proves nothing about it.

## How FediTap discovers

### Without an account

The browser reads the link itself.

```mermaid
flowchart TD
  start([Link]) --> claimed{bsky.app or at:// address?}
  claimed -- yes --> appview([Read from Bluesky's public API])
  claimed -- no --> ap{ActivityPub at this address?}
  ap -- yes --> fedi([Show the Fediverse post or profile])
  ap -- no --> alt{rel=alternate head link<br>that can be read?}
  alt -- yes --> fedi
  alt -- no --> readable{May the browser<br>read the page?}
  readable -- yes --> tags[atproto head tags]
  readable -- no --> cardyb[Bluesky's card service,<br>then check the record names this address]
  tags --> what{What is named?}
  cardyb --> what
  what -- "a Bluesky post, directly or by bskyPostRef" --> bpost([Show the post])
  what -- a document with no post --> author([Show the author, with a notice])
  what -- only a publication --> account([Show the publishing account])
  what -- nothing --> none([Plain shared link])
```

FediTap does not read the `Link` header. Asking the card service is described under "Privacy and security" in the [README](../README.md).

### With a Fediverse account

The account's server resolves the link, so the page's CORS doesn't matter to it, but the site's server-to-server behaviour does.

```mermaid
flowchart TD
  start([Link]) --> server{Account's server<br>resolves it?}
  server -- yes --> show([Show it, with buttons])
  server -- no --> ask{Does the browser find<br>another address for it?}
  ask -- yes --> retry{Server resolves<br>that one?}
  retry -- yes --> show
  retry -- no --> fail([Report the first failure])
  ask -- no --> fail
```

## Discovery traces

Under a loaded link, or one that didn't open, **Discovery traces** (closed at first) runs each route above on its own, through the same code the app uses, and shows what it found and every request and response: JSON indented, a web page as the tags of its head, long bodies cut. It works without an account; with accounts, each one's server is asked too. Nothing is requested until it is opened. `&debug` on the address opens it.

**Copy report** gives Markdown to paste into an upstream issue. It leaves out the accounts' results. A request that got no answer and one refused by CORS look the same, because the browser doesn't say which.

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
