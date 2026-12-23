# How discovery should work

A shared link is usually a web page. To like, repost or reply, FediTap has to find the ActivityPub object or atproto record behind it. This page says what a site should publish for that. [Integrations](integrations.md) says which sites do.

```mermaid
flowchart LR
  link([Shared link: a web page]) --> fedi[ActivityPub object]
  link --> doc[atproto document]
  doc --> post[Bluesky post]
  fedi --> act([Like, repost, reply])
  post --> act
```

## Fediverse (ActivityPub)

[ActivityPub](https://www.w3.org/TR/activitypub/#retrieving-objects), a W3C Recommendation, only covers the object's own address, its `id`. A server MUST return the object there for `Accept: application/ld+json; profile="https://www.w3.org/ns/activitystreams"`, and SHOULD for `application/activity+json`.

Getting from a web page to the object is covered by [ActivityPub and HTML Discovery](https://swicg.github.io/activitypub-html-discovery/), a **draft** from a W3C community group. It is not a standard.

| Level | The page should |
| --- | --- |
| SHOULD | have the same URL as the object's `id` and choose HTML or ActivityPub by the `Accept` header (a `303` to the object is also allowed) |
| SHOULD | name the object in its head: `<link rel="alternate" type="application/activity+json" href="…id…">` |
| SHOULD | send the same as a header: `Link: <…id…>; rel="alternate"; type="application/activity+json"` |
| SHOULD | name its author: `<link rel="author" type="application/activity+json" href="…actor id…">` |
| MAY | add `<meta name="fediverse:creator" content="@user@example.com">` (credits the author; does not identify the object) |

The object SHOULD name the page in `url`, as a `Link` with `mediaType: "text/html"`.

A browser app also needs `Access-Control-Allow-Origin` on the page and the object. No discovery document asks for it. The `profile` form of `Accept` also triggers an `OPTIONS` preflight, which must succeed.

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
- The publication's `url` plus the document's `path` is the page's address. Readers check this.
- The document's optional `bskyPostRef` names the Bluesky post. Without it there is nothing to like, repost or reply to.

Sites also use `<meta name="at:canonical">` and `<meta name="at:alternate">`, which I found no specification for. They use them differently, so FediTap reads `at:canonical` only for a `site.standard.document` and `at:alternate` only for an `app.bsky.feed.post`. CORS matters here too.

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

Solid lines are references. The dotted line is the check: a record that doesn't lead back to the page is not trusted.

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

FediTap does not read the `Link` header. The [README](../README.md) explains what the card service learns.

### With a Fediverse account

Your server fetches the link, so CORS doesn't affect it. How the site answers other servers does.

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

**Discovery traces**, under a link, runs each route above through the app's own code. It shows each result with its requests and responses: JSON indented, web pages cut to their head tags, long bodies trimmed. **Copy as curl** copies a request as a command with this page's `Origin`; a token is never included. It works without an account. With accounts, it also asks each account's server.

Nothing is requested until you open it. Add `&debug` to the address to open it straight away.

**Copy report** gives Markdown for an upstream issue, without your accounts' results. The browser can't tell a CORS refusal from no answer, so both look the same.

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
