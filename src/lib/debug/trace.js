// Records the requests a piece of code makes, so the debug page shows what discovery really did without
// the discovery code knowing about it. Only addresses and answers are kept: no headers that carry a
// token, and no bodies. One recording at a time, since it listens to the page's one `fetch`.

export async function traced(run) {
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
