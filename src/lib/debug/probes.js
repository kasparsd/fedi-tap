import { previewTarget } from "../activitypub/activity.js";
import { alternateIn } from "../activitypub/page.js";
import { parseAtLink } from "../atproto/link.js";
import { previewPage } from "../atproto/page.js";
import { previewAtLink } from "../atproto/read.js";
import { backendFor, previewLink } from "../backend.js";
import { readPage } from "../head.js";
import { withAccount } from "../store.js";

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
 * The probes for `href`. `accounts` are the saved ones: each one's own server is asked too. Those are
 * marked `private`, and are left out of the report that is meant to be pasted elsewhere.
 */
export function probes(href, accounts = []) {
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
        run: () =>
          withAccount(account.actor, backendFor, async (own, renew) =>
            target(await backendFor(own).resolve(own, href, renew)),
          ),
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

// What each request is for, told from its address and `Accept`. The first that matches counts.
const PURPOSES = [
  [
    /\/v1\/extract\?/u,
    "Ask Bluesky’s card service what the page names, as the browser can’t read it",
  ],
  [/\/\.well-known\/webfinger/u, "Look up the handle with WebFinger"],
  [/resolveHandle/u, "Find the account behind the handle"],
  [/getRecord\?.*site\.standard\.document/u, "Read the page’s document record"],
  [/getRecord\?.*site\.standard\.publication/u, "Read the site’s publication record"],
  [/getRecord\?.*app\.bsky\.feed\.post/u, "Read the Bluesky post, to check it links the page"],
  [/app\.bsky\.actor\.getProfile/u, "Read the Bluesky profile"],
  [/app\.bsky\.feed\./u, "Read the Bluesky post"],
  [/\/did\.json$|\/did:(?:plc|web):[^/]*$/u, "Find the server that holds the author’s records"],
  [/\/api\/v2\/search\?/u, "Ask your server to find the link"],
];

export function purpose({ method, url, accept, auth, body }) {
  const known = PURPOSES.find(([pattern]) => pattern.test(url));
  if (known) return known[1];
  if (auth && method === "POST") return "Ask your server to fetch the link";
  if (auth) return "Ask your server";
  if (/activity\+json|ld\+json/u.test(accept)) {
    // An answer that is an actor is a profile, usually the author's.
    return /"type": "(?:Person|Organization|Group|Service|Application)"/u.test(body ?? "")
      ? "Read a profile over ActivityPub"
      : "Ask the address for ActivityPub";
  }
  if (/text\/html/u.test(accept)) return "Read the web page, for what its head names";
  return "Read the address";
}

/** What was asked, as it is shown. */
export const requestText = ({ method, url, accept, auth, data }) =>
  [
    `${method} ${url}`,
    accept && `Accept: ${accept}`,
    auth && "Authorization: (hidden)",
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
    auth && "Authorization: Bearer YOUR_TOKEN",
  ].filter(Boolean);
  return [
    `curl -sS -i${method === "GET" ? "" : ` -X ${method}`} ${quoted(url)}`,
    ...headers.map((header) => `-H ${quoted(header)}`),
    ...(data ? [`--data-raw ${quoted(data)}`] : []),
  ].join(" \\\n  ");
}

/** What came back, as it is shown. */
export const responseText = ({ status, type, body, failed }) =>
  failed ?? [`${status} ${type}`.trim(), body].filter(Boolean).join("\n\n");

/** The results as Markdown, to paste into an issue. Account probes are left out. */
export const report = (href, results, date = new Date()) =>
  [
    `Discovery of ${href} (FediTap, ${date.toISOString().slice(0, 10)})`,
    ...results
      .filter((result) => !result.private && result.state !== "running")
      .flatMap((result) => [
        "",
        `### ${result.title}: ${result.state}`,
        ...result.lines.map((line) => `- ${line}`),
        "",
        ...result.requests.flatMap((request) => [
          "",
          `**${purpose(request)}**`,
          "",
          "```",
          requestText(request),
          "",
          // A body may hold the fence itself.
          responseText(request).replaceAll("```", "` ` `"),
          "```",
        ]),
      ]),
  ].join("\n");
