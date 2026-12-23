---
title: How discovery should work
description: What a site should publish so that a shared link can be liked, reposted and replied to.
---

# How discovery should work

A shared link is usually a web page. To like, repost or reply, FediTap must find the ActivityPub object or Bluesky post behind it. This page lists what a site should publish so that apps can find them. [Integrations](integrations.md) lists the results and open issues for each publisher.

```mermaid
flowchart LR
  link([Shared link: a web page]) --> fedi[ActivityPub object]
  link --> doc[atproto document]
  doc --> post[Bluesky post]
  fedi --> act([Like, repost, reply])
  post --> act
```

[Social Web](social-web.html) is an illustration, at `social-web.html` in this folder and part of the app build, of how the forms of a post or profile can point to each other. It includes mappings no specification defines, marked "Proposed", and FediTap does not read all of them. Add `?kind=post&from=web&to=ap` to its address to open one pair without animation: `kind` is `post` or `profile`, and `from` and `to` are `web`, `ap`, `at`, `nostr`, `rss`, `atom`, `jsonfeed` or `markdown`; `to` also takes `indieweb`, and for a profile `email`, `matrix` or `xmpp`, all from the web only.

## Fediverse (ActivityPub)

[ActivityPub](https://www.w3.org/TR/activitypub/#retrieving-objects), a W3C Recommendation, covers only the object's own address, its `id`. A server MUST return the object at that address for `Accept: application/ld+json; profile="https://www.w3.org/ns/activitystreams"`, and SHOULD for `application/activity+json`.

[ActivityPub and HTML Discovery](https://swicg.github.io/activitypub-html-discovery/) covers the step from a web page to its object. It is a **draft** from a W3C community group and has not become a standard. It asks this of the page:

| Level | Requirement |
| --- | --- |
| SHOULD | Use the object's `id` as the page URL, and return HTML or ActivityPub according to the `Accept` header. A `303` redirect to the object is also allowed. |
| SHOULD | Name the object in the head: `<link rel="alternate" type="application/activity+json" href="…id…">` |
| SHOULD | Name the object in a header: `Link: <…id…>; rel="alternate"; type="application/activity+json"` |
| SHOULD | Name the author in the head: `<link rel="author" type="application/activity+json" href="…actor id…">` |
| MAY | Credit the author with `<meta name="fediverse:creator" content="@user@example.com">`. This tag does not identify the object. |

The object SHOULD link back to the page in `url`, as a `Link` with `mediaType: "text/html"`.

Browser apps can read the page and the object only if both send `Access-Control-Allow-Origin` (CORS). The discovery documents do not ask for this header. The `profile` form of `Accept` also triggers an `OPTIONS` preflight, which must succeed.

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

No W3C or IETF standard covers this step. [standard.site](https://standard.site/docs/verification/) is a community convention for long-form writing:

- A post page names its document in the head: `<link rel="site.standard.document" href="at://did/site.standard.document/rkey">`.
- The domain serves `/.well-known/site.standard.publication` with the publication's `at://` address. A publication below the root appends its path to the `.well-known` address.
- The publication's `url` plus the document's `path` must equal the page's address. Readers use this to verify the record.
- The document's optional `bskyPostRef` names the Bluesky post, which is what people like, repost and reply to.

Sites also use `<meta name="at:canonical">` and `<meta name="at:alternate">`. No specification for these tags was found, and sites use them differently. FediTap accepts `at:canonical` only when it names a `site.standard.document`, and `at:alternate` only when it names an `app.bsky.feed.post`. If a page names a document, but no post through `at:alternate` or `bskyPostRef`, FediTap resolves the link to the author.

Browser apps need `Access-Control-Allow-Origin` on these pages too.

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

Solid lines are references. The dotted line is the verification.

Any page can name anyone's record, so FediTap uses a record only when it leads back to the page:

| Record the page names | Used when |
| --- | --- |
| `site.standard.document` | its publication's `url` plus its `path` is the page's address (tracking parameters are ignored) |
| `site.standard.publication` (used when no document counts) | its `url` is the page's address or above it |
| `app.bsky.feed.post` | the same account wrote the document or publication above |

## How FediTap discovers

### Without an account

The browser reads the link directly.

```mermaid
flowchart TD
  start([Link]) --> claimed{bsky.app or at:// address?}
  claimed -- yes --> appview([Read from Bluesky's public API])
  claimed -- no --> ap{ActivityPub at this address?}
  ap -- yes --> fedi([Resolve to the Fediverse post or profile])
  ap -- no --> alt{rel=alternate head link<br>that can be read?}
  alt -- yes --> fedi
  alt -- no --> readable{May the browser<br>read the page?}
  readable -- yes --> tags[atproto head tags]
  readable -- no --> cardyb[Bluesky's card service]
  tags --> check[Keep records that<br>lead back to the page]
  check --> what{What is left?}
  cardyb --> check
  what -- "a Bluesky post, directly or by bskyPostRef" --> bpost([Resolve to the post])
  what -- a document with no post --> author([Resolve to the author, with a notice])
  what -- only a publication --> account([Resolve to the publishing account])
  what -- nothing --> none([Plain shared link])
```

FediTap does not read the `Link` header. The README explains [what the card service receives](../README.md#privacy-and-security).

### With a Fediverse account

The account's server fetches the link, so CORS does not apply. The result depends on how the site answers requests from other servers. If the server fails, the browser looks for another address as it does without an account.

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

## Traces

**Traces**, at the bottom of the page, shows what FediTap asked and what came back. It has two parts, each closed until you open it.

- **Discovery of this link** runs each route above for the link on screen and shows its result. With accounts connected, it also asks each account's server. It runs only when you open it.
- **Requests** lists every request since the page opened, grouped by the action that made it: signing in, opening a link, liking, posting. A request made while an action is under way is listed under it.
- **Copy as curl** copies one request as a command, with FediTap's `Origin` and a placeholder for any token.
- **Copy report** copies the discovery results as Markdown for an upstream issue. It holds public requests only, none naming your accounts.
- Responses are shortened: web pages show only their head tags, and long bodies are cut. Signing in leaves the page, so requests made before that are not kept.
- A CORS refusal and a missing answer look the same, because the browser does not tell them apart.

To open Traces on page load, add `?debug` (or `&debug`) to the FediTap address.

## Check a link

Set `u` to the page's address.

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

Step 1 should print an `access-control-allow-origin` header and the tags that name the object or document. Step 2 should print an ActivityPub content type or a redirect to the object. Step 3 should print the publication's `at://` address.

### Read an atproto record

Take `did`, `collection` and `rkey` from the `at://did/collection/rkey` address. The commands find the author's server and read the record from it.

```sh
did=did:plc:…; collection=site.standard.document; rkey=…
pds=$(curl -sS "https://plc.directory/$did" | jq -r '.service[0].serviceEndpoint')
curl -sS "$pds/xrpc/com.atproto.repo.getRecord?repo=$did&collection=$collection&rkey=$rkey" | jq .value
```
