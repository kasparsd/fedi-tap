// Records every request the app makes, so a person can see what it did: discovery, signing in, posting,
// reacting. The record is kept in memory only, and is gone when the page closes. Of a request, the method,
// address, `Accept`, `Content-Type` and body are kept, and of a token only that one was sent; of an answer,
// its status, type and a readable part of its body. Anything named like a token or secret is hidden.

// How much of a body is read, and how much of it is shown.
const READ = 200000;
const SHOWN = 4000;

/** The start of a body as text, read no further than `READ` characters. */
async function start(response) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let text = "";
  while (text.length < READ) {
    const { done, value } = await reader.read();
    if (done) return text;
    text += decoder.decode(value, { stream: true });
  }
  reader.cancel().catch(() => {});
  return text;
}

// How many requests are kept, the oldest dropped first.
const KEPT = 100;

const hide = (key, value) => (/token|secret|password/iu.test(key) ? "(hidden)" : value);

/** A request's body with anything that signs in hidden, or "" when there is none. */
function sent(body) {
  if (!body) return "";
  const secret = /token|secret|password|code|verifier|assertion/iu;
  if (body instanceof URLSearchParams) {
    const shown = new URLSearchParams();
    for (const [key, value] of body) shown.append(key, secret.test(key) ? "(hidden)" : value);
    return String(shown);
  }
  if (typeof body !== "string") return "(not shown)";
  try {
    return JSON.stringify(JSON.parse(body), (key, value) =>
      secret.test(key) ? "(hidden)" : value,
    );
  } catch {
    return secret.test(body) ? "(not shown)" : body;
  }
}

/** A body to read: JSON indented, a web page cut down to the tags of its head, anything else as it is. */
export function readable(text, type) {
  let out = text;
  if (/json/iu.test(type)) {
    try {
      out = JSON.stringify(JSON.parse(text), hide, 2);
    } catch {
      // Cut off while reading, so it can't be hidden key by key: leave out rather than risk a token.
      out = /_token|secret/iu.test(text) ? "(not shown)" : text;
    }
  } else if (/html/iu.test(type)) {
    const tags = text
      .split(/<\/head\s*>/iu)[0]
      .match(/<(?:title>[^<]*<\/title|link\b[^>]*|meta\b[^>]*)>/giu);
    out = (tags ?? []).join("\n");
  }
  return out.length > SHOWN ? `${out.slice(0, SHOWN)}\n… (cut)` : out;
}

const log = [];
let made = 0;
const listeners = new Set();
const notify = () => {
  for (const listener of listeners) listener();
};

// The actions under way. A request belongs to the one started last; with none, to no action.
const actions = [];
const OTHER = { id: 0, title: "Other requests" };

/** Notes that an action has started, so its requests are listed together. Returns how to end it. */
export function action(title) {
  const started = { id: ++made, title };
  actions.push(started);
  const end = () => {
    const at = actions.indexOf(started);
    if (at >= 0) actions.splice(at, 1);
  };
  return Object.assign(end, { group: started });
}

/** Runs `run` as an action. */
export async function during(title, run) {
  const end = action(title);
  try {
    return await run();
  } finally {
    end();
  }
}

/** The requests made so far, oldest first. */
export const entries = () => [...log];

/** Calls `listener` whenever a request is made or answered. Returns how to stop. */
export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function clear() {
  log.length = 0;
  notify();
}

/** An address with any secret in its query hidden. */
function shownUrl(href) {
  try {
    const url = new URL(href, globalThis.location?.href);
    let hidden = false;
    for (const key of [...url.searchParams.keys()]) {
      if (/token|secret|password|^code$|verifier/iu.test(key)) {
        url.searchParams.set(key, "(hidden)");
        hidden = true;
      }
    }
    return hidden ? url.href : href;
  } catch {
    return href;
  }
}

const TEXT = /json|html|text|xml|x-www-form-urlencoded/iu;

/** Starts recording: replaces `scope.fetch` with one that notes each request and passes it on unchanged. */
export function record(scope = globalThis) {
  const original = scope.fetch;
  scope.fetch = (input, init) => {
    const request = input instanceof Request ? input : null;
    const headers = new Headers(init?.headers ?? request?.headers);
    const entry = {
      seq: ++made,
      at: Date.now(),
      group: actions.at(-1) ?? OTHER,
      method: init?.method ?? request?.method ?? "GET",
      url: shownUrl(String(request?.url ?? input)),
      accept: headers.get("Accept") ?? "",
    };
    const contentType = headers.get("Content-Type");
    if (contentType) entry.contentType = contentType;
    const scheme = headers.get("Authorization")?.split(" ")[0];
    if (scheme) entry.auth = scheme;
    // A `Request`'s own body is read from a copy, taken before it is sent. Files are not read.
    const type = contentType ?? "";
    const copy = !init?.body && request?.body && TEXT.test(type) ? request.clone() : null;
    const noted = Promise.resolve(copy ? copy.text() : (init?.body ?? (request?.body ? {} : null)))
      .then((body) => {
        if (body) entry.data = sent(body);
      })
      .catch(() => {});
    log.push(entry);
    if (log.length > KEPT) log.shift();

    const answer = original.call(scope, input, init);
    // The caller gets its answer at once; the copy is read alongside.
    const read = answer.then(
      async (response) => {
        entry.status = response.status;
        entry.type = response.headers.get("Content-Type") ?? "";
        if (!TEXT.test(entry.type)) return;
        const copied = response.clone();
        entry.body = await start(copied)
          .then((text) => readable(text, entry.type))
          .catch(() => "");
      },
      (error) => {
        // The browser doesn't say whether a site refused this page (CORS) or never answered.
        entry.failed =
          { TimeoutError: "timed out", AbortError: "cancelled" }[error?.name] ??
          "blocked (CORS) or no answer";
      },
    );
    // Not enumerable, so it stays out of copies of the entry.
    Object.defineProperty(entry, "done", {
      value: Promise.all([noted, read]).then(notify, () => {}),
    });
    notify();
    return answer;
  };
  return () => {
    scope.fetch = original;
  };
}

let last = Promise.resolve();

/** The action that discovery traces run as. */
export const DISCOVERY = "Discovery traces";

/**
 * Runs `run`, one of discovery's routes, and returns what it returned or threw, with its requests. Traced
 * runs take turns; a request the app makes on its own meanwhile is in the list too.
 */
export function traced(run) {
  const next = last.then(async () => {
    const end = action(DISCOVERY);
    const own = new Set();
    const stop = subscribe(() => {
      for (const entry of log) if (entry.group === end.group) own.add(entry);
    });
    let outcome;
    try {
      outcome = { value: await run() };
    } catch (error) {
      outcome = { error };
    }
    stop();
    end();
    const requests = [...own];
    await Promise.all(requests.map((entry) => entry.done));
    return { ...outcome, requests };
  });
  last = next;
  return next;
}
