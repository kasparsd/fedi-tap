// Records the requests a piece of code makes, so the debug page shows what discovery really did without
// the discovery code knowing about it. Of a request, only the method, address and `Accept` are kept, never
// a header that carries a token; of an answer, its status, type and a readable part of its body, with
// anything named like a token or secret hidden. It listens to the page's one `fetch`, so recordings take turns.

let last = Promise.resolve();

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

const hide = (key, value) => (/token|secret|password/iu.test(key) ? "(hidden)" : value);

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

export function traced(run) {
  const next = last.then(() => record(run));
  last = next;
  return next;
}

async function record(run) {
  const original = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (input, init) => {
    const request = input instanceof Request ? input : null;
    const headers = new Headers(init?.headers ?? request?.headers);
    const entry = {
      method: init?.method ?? request?.method ?? "GET",
      url: String(request?.url ?? input),
      accept: headers.get("Accept") ?? "",
    };
    requests.push(entry);
    try {
      const response = await original(input, init);
      entry.status = response.status;
      entry.type = response.headers.get("Content-Type") ?? "";
      entry.body = await start(response.clone())
        .then((text) => readable(text, entry.type))
        .catch(() => "");
      return response;
    } catch (error) {
      // The browser doesn't say whether a site refused this page (CORS) or never answered.
      entry.failed = error?.name === "TimeoutError" ? "timed out" : "blocked (CORS) or no answer";
      throw error;
    }
  };
  try {
    return { value: await run(), requests };
  } catch (error) {
    return { error, requests };
  } finally {
    globalThis.fetch = original;
  }
}
