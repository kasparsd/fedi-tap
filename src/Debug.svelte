<script>
  // What discovery tried for one link, route by route. Reached at `?debug&url=…`.
  import { failureLine, probes, report, requestLine } from "./lib/debug/probes.js";
  import { traced } from "./lib/debug/trace.js";
  import { readStore } from "./lib/store.js";
  import { httpsUrl } from "./lib/url.js";

  const shared = new URLSearchParams(location.search).get("url") ?? "";
  let value = $state(shared);
  let checked = $state("");
  let results = $state([]);
  let running = $state(false);
  let message = $state("");

  function accounts() {
    try {
      return Object.values(readStore().accounts);
    } catch {
      return [];
    }
  }

  async function run() {
    const href = httpsUrl(value.trim())?.href;
    if (running) return;
    results = [];
    message = href ? "" : "Enter an https:// link.";
    if (!href) return;
    running = true;
    checked = href;
    history.replaceState(null, "", `?${new URLSearchParams({ debug: "", url: href })}`);
    // One at a time, so each request belongs to the probe that made it.
    for (const probe of probes(href, accounts())) {
      const at = results.length;
      const head = { id: probe.id, title: probe.title, private: probe.private };
      results.push({ ...head, state: "running", lines: [], requests: [] });
      const { value: outcome, error, requests } = await traced(probe.run);
      results[at] = {
        ...head,
        state: error ? "failed" : outcome.found ? "found" : "nothing",
        lines: error ? [failureLine(error)] : outcome.lines,
        requests,
      };
    }
    running = false;
    message = "Done.";
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(report(checked, results));
      message = "Report copied.";
    } catch {
      message = "Couldn’t copy. Select the results instead.";
    }
  }

  function submit(event) {
    event.preventDefault();
    void run();
  }

  document.title = "Debug discovery – ⁂tap";
  if (shared) void run();
</script>

<main data-view="debug">
  <header class="row">
    <a href="./" aria-label="FediTap"><abbr title="fedi">⁂</abbr>tap</a>
  </header>
  <h1>Debug discovery</h1>
  <p class="quiet">
    Tries each way of finding what a link is. It asks the link’s own site, your server for each
    connected account, and Bluesky when a page can’t be read.
  </p>
  <form onsubmit={submit}>
    <label for="debug-url">Link</label>
    <input id="debug-url" type="url" bind:value autocomplete="off" autocapitalize="off" spellcheck="false">
    <button type="submit" id="debug-run" class="primary" aria-disabled={running ? "true" : undefined}>
      Check
    </button>
  </form>
  <p class="quiet" role="status">{running ? "Checking…" : message}</p>

  {#each results as result (result.id)}
    <section class="card probe" data-probe={result.id} data-state={result.state}>
      <h2>{result.title}</h2>
      <p><strong>{{ running: "Checking…", found: "Found", nothing: "Nothing", failed: "Failed" }[result.state]}</strong></p>
      {#each result.lines as line}<p>{line}</p>{/each}
      {#if result.requests.length}
        <details open>
          <summary>Requests ({result.requests.length})</summary>
          <ul>
            {#each result.requests as request}<li>{requestLine(request)}</li>{/each}
          </ul>
        </details>
      {/if}
    </section>
  {/each}

  {#if results.length && !running}
    <button type="button" id="debug-copy" onclick={copy}>Copy report</button>
    <p class="quiet">The report leaves out your accounts’ results.</p>
  {/if}
</main>
