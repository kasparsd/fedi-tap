import { previewTarget } from "../activitypub/activity.js";
import { alternateIn } from "../activitypub/page.js";
import { parseAtLink } from "../atproto/link.js";
import { previewPage } from "../atproto/page.js";
import { previewAtLink } from "../atproto/read.js";
import { previewLink } from "../backend.js";
import { readPage } from "../head.js";

// Each route discovery can take, on its own, through the same code the app runs. A probe's `run` returns
// `{ found, lines }`: whether it led anywhere, and what it saw. A thrown failure is reported as it is.

const target = (object) => ({
  found: true,
  lines: [
    `${object.isActor ? "Profile" : "Post"}: ${object.name ?? ""} ${object.handle ?? ""}`.trim(),
    `id: ${object.id}`,
    ...(object.link && object.link !== object.id ? [`page: ${object.link}`] : []),
    ...(object.notice ? [object.notice] : []),
  ],
});

const nothing = (...lines) => ({ found: false, lines });

async function headLink(href) {
  const page = await readPage(href);
  if (!page) return nothing("No HTML page to read at this address.");
  if (page.blocked) return nothing("The browser may not read the page, so its head is unknown.");
  const alternate = alternateIn(page);
  if (!alternate) return nothing('The page\'s head names no ActivityPub object (rel="alternate").');
  const read = target(await previewTarget(alternate));
  return { ...read, lines: [`The page names ${alternate}`, ...read.lines] };
}

async function atprotoPage(href) {
  const lines = [];
  const object = await previewPage(href, ({ blocked, named, records }) => {
    if (blocked)
      lines.push("The browser may not read the page, so Bluesky's card service was asked.");
    for (const [name, address] of Object.entries(named)) {
      // A publication is only looked at when no document counts.
      const unused = name === "publication" && records.document;
      const counts =
        records[name] === address ? "" : unused ? " (not needed)" : " (not used: not confirmed)";
      if (address) lines.push(`${name}: ${address}${counts}`);
    }
  });
  if (!object) return nothing(...lines, "No record that leads back to this address was found.");
  const read = target(object);
  return { ...read, lines: [...lines, ...read.lines] };
}

/**
 * The probes for `href`. `accounts` are the saved ones: each one's own server is asked too, with `readAs`,
 * the way the app reads a link. Those are marked `private`, and are left out of the report.
 */
export function probes(href, accounts = [], readAs = undefined) {
  return [
    {
      id: "activitypub",
      title: "ActivityPub at this address",
      run: async () => target(await previewTarget(href)),
    },
    { id: "head-link", title: "ActivityPub named by the page", run: () => headLink(href) },
    ...(parseAtLink(href)
      ? [
          {
            id: "atproto-address",
            title: "atproto address",
            run: async () => target(await previewAtLink(href)),
          },
        ]
      : []),
    {
      id: "atproto-page",
      title: "atproto records named by the page",
      run: () => atprotoPage(href),
    },
    {
      id: "preview",
      title: "What FediTap shows without an account",
      run: async () => target(await previewLink(href)),
    },
    ...accounts
      .filter((account) => !account.needsReauth)
      .map((account) => ({
        id: `account-${account.actor}`,
        title: `Your server, as ${account.handle}`,
        private: true,
        run: async () => target(await readAs(account.actor, href)),
      })),
  ];
}

/** A failure as one line: what went wrong, why, and the technical detail when there is one. */
export const failureLine = (error) =>
  // What `fetch` throws says only that it failed, in words that differ between browsers.
  error instanceof TypeError
    ? "The request got no readable answer: the site doesn't allow this page (CORS), or it is unreachable."
    : [error?.title, error?.message, error?.detail && `(${error.detail})`]
        .filter(Boolean)
        .join(" · ");

// What each request is for, told from its method and address. The first that matches counts.
const PURPOSES = [
  [
    /\/v1\/extract\?/u,
    "Ask Bluesky’s card service what the page names, as the browser can’t read it",
  ],
  [/\/\.well-known\/webfinger/u, "Look up the handle with WebFinger"],
  [/\/\.well-known\/oauth-/u, "Ask how to sign in"],
  [/^POST .*(?:\/oauth\/token|\/token$)/u, "Sign in: get or renew the access token"],
  [/^POST .*\/oauth\/(?:par|authorize)/u, "Sign in: send the request"],
  [/^POST .*(?:\/api\/v1\/apps|\/register)/u, "Sign in: register this app"],
  [/verify_credentials/u, "Read your account"],
  [/^POST .*createRecord/u, "Create a record: a post, like, repost or follow"],
  [/^POST .*deleteRecord/u, "Delete a record: undo"],
  [/^POST .*uploadBlob/u, "Upload an image"],
  [/^POST .*\/api\/v2\/media/u, "Upload an image"],
  [/^GET .*\/api\/v1\/media\//u, "Check on an uploaded image"],
  [/^POST .*\/(?:un)?favourite$/u, "Like, or take it back"],
  [/^POST .*\/(?:un)?reblog$/u, "Repost, or take it back"],
  [/^POST .*\/(?:un)?bookmark$/u, "Bookmark, or take it back"],
  [/^POST .*\/(?:un)?follow$/u, "Follow, or take it back"],
  [/^POST .*\/api\/v1\/statuses$/u, "Publish a post"],
  [/resolveHandle/u, "Find the account behind the handle"],
  [/getRecord\?.*site\.standard\.document/u, "Read the page’s document record"],
  [/getRecord\?.*site\.standard\.publication/u, "Read the site’s publication record"],
  [/app\.bsky\.actor\.getProfile/u, "Read the Bluesky profile"],
  [/app\.bsky\.feed\./u, "Read the Bluesky post"],
  [/\/did\.json$|\/did:(?:plc|web):[^/]*$/u, "Find the server that holds the author’s records"],
  [/\/api\/v2\/search\?/u, "Ask your server to find the link"],
  [/\/api\/v[12]\/instance/u, "Ask what kind of server this is"],
];

export function purpose({ method, url, accept, auth, data, body }) {
  const known = PURPOSES.find(([pattern]) => pattern.test(`${method} ${url}`) || pattern.test(url));
  if (known) return known[1];
  if (auth && method === "POST") {
    // An ActivityPub server's proxy takes only the id to fetch.
    return data?.startsWith("id=") ? "Ask your server to fetch the link" : "Send to your server";
  }
  if (auth) return "Ask your server";
  if (/activity\+json|ld\+json/u.test(accept)) {
    // An answer that is an actor is a profile, usually the author's.
    return /"type": "(?:Person|Organization|Group|Service|Application)"/u.test(body ?? "")
      ? "Read a profile over ActivityPub"
      : "Ask the address for ActivityPub";
  }
  if (/text\/html/u.test(accept)) return "Read the web page, for what its head names";
  return method === "GET" ? "Read the address" : "Send to the server";
}

/** What was asked, as it is shown. */
export const requestText = ({ method, url, accept, auth, data }) =>
  [
    `${method} ${url}`,
    accept && `Accept: ${accept}`,
    auth && `Authorization: ${auth} (hidden)`,
    data && `\n${data}`,
  ]
    .filter(Boolean)
    .join("\n");

const quoted = (text) => `'${text.replaceAll("'", `'\\''`)}'`;

/**
 * The request as a `curl` command, sent with this page's `Origin` so the answer shows whether a browser may
 * read it. A token is never included: the command has a placeholder for it.
 */
export function curlCommand({ method, url, accept, contentType, auth, data }, origin) {
  const headers = [
    origin && `Origin: ${origin}`,
    accept && `Accept: ${accept}`,
    contentType && `Content-Type: ${contentType}`,
    auth && `Authorization: ${auth} YOUR_TOKEN`,
    // A DPoP token also needs a proof signed for this request, which only the app can make.
    auth === "DPoP" && "DPoP: YOUR_PROOF",
  ].filter(Boolean);
  return [
    `curl -sS -i${method === "GET" ? "" : ` -X ${method}`} ${quoted(url)}`,
    ...headers.map((header) => `-H ${quoted(header)}`),
    ...(data ? [`--data-raw ${quoted(data)}`] : []),
  ].join(" \\\n  ");
}

/** What came back, as it is shown. */
export const responseText = ({ status, type, body, failed }) =>
  failed ?? (status ? [`${status} ${type}`.trim(), body].filter(Boolean).join("\n\n") : "Waiting…");

/**
 * Whether a request may go into a report: a plain public read that names none of the person's accounts.
 * The app keeps working while discovery is traced, so what it asks then must not slip in.
 */
function publishable({ method, url, auth, data }, href, accounts) {
  if (method !== "GET" || auth || data) return false;
  if (new URL(url).origin === new URL(href).origin) return true;
  const asked = decodeURIComponent(url).toLowerCase();
  return !accounts.some((account) =>
    [account.actor, account.handle?.replace(/^@/u, ""), account.api, account.origin]
      .filter(Boolean)
      .some((name) => asked.includes(String(name).toLowerCase())),
  );
}

// Text from other sites goes in a fence, which it can't close, so none of it is read as Markdown.
const fenced = (text) => ["```", text.replaceAll("```", "` ` `"), "```"];

/** The results as Markdown, to paste into an issue: public probes and public requests only. */
export const report = (href, results, accounts = [], date = new Date()) =>
  [
    `Discovery of ${href} (FediTap, ${date.toISOString().slice(0, 10)})`,
    ...results
      .filter((result) => !result.private && result.state !== "running")
      .flatMap((result) => [
        "",
        `### ${result.title}: ${result.state}`,
        ...fenced(result.lines.join("\n")),
        ...result.requests
          .filter((request) => publishable(request, href, accounts))
          .flatMap((request) => [
            "",
            `**${purpose(request)}**`,
            "",
            ...fenced(`${requestText(request)}\n\n${responseText(request)}`),
          ]),
      ]),
  ].join("\n");
