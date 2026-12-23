<script>
  // What discovery tries for the link on screen, route by route, under a disclosure. Nothing is asked
  // until it is opened (`?debug` on the address opens it); then each route runs again, with its requests.
  import { onDestroy } from "svelte";
  import { curlCommand, failureLine, probes, purpose, report, requestText, responseText } from "../lib/debug/probes.js";
  import { traced } from "../lib/debug/trace.js";
  import { app } from "../state.svelte.js";

  let { href } = $props();

  const open = new URLSearchParams(location.search).has("debug");
  let results = $state([]);
  let running = $state(false);
  let started = false;
  let gone = false;
  let message = $state("");

  // Another link was opened: what is left to try is not wanted.
  onDestroy(() => (gone = true));

  async function run() {
    started = true;
    running = true;
    // One at a time, so each request belongs to the probe that made it.
    for (const probe of probes(href, $state.snapshot(app.accounts))) {
      if (gone) return;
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
  }

  // The request whose command was just copied, to say so on its own button.
  let copied = $state.raw(null);

  async function copyCurl(request, id) {
    try {
      await navigator.clipboard.writeText(curlCommand(request, location.origin));
      copied = request.url + id;
      message = "Command copied.";
    } catch {
      message = "Couldn’t copy.";
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(report(href, results));
      message = "Report copied.";
    } catch {
      message = "Couldn’t copy. Select the results instead.";
    }
  }
</script>

<details
  id="discovery"
  {open}
  ontoggle={(event) => {
    if (event.currentTarget.open && !started) void run();
  }}
>
  <summary>Discovery traces</summary>
  <p class="quiet">
    Tries each way of finding what this link is. It asks the link’s own site, your server for each
    connected account, and Bluesky when a page can’t be read.
  </p>

  {#each results as result (result.id)}
    <section class="card probe" data-probe={result.id} data-state={result.state}>
      <h3>{result.title}</h3>
      <p><strong>{{ running: "Checking…", found: "Found", nothing: "Nothing", failed: "Failed" }[result.state]}</strong></p>
      {#each result.lines as line}<p>{line}</p>{/each}
      {#if result.requests.length}
        {#each result.requests as request}
          <div class="exchange">
            <h4>{purpose(request)}</h4>
            <p class="quiet">Request</p>
            <pre><code>{requestText(request)}</code></pre>
            <p class="quiet">Response</p>
            <pre><code>{responseText(request)}</code></pre>
            <button type="button" class="copy-curl" onclick={() => copyCurl(request, result.id)}>
              {copied === request.url + result.id ? "Copied" : "Copy as curl"}
            </button>
          </div>
        {/each}
      {/if}
    </section>
  {/each}

  {#if results.length && !running}
    <button type="button" id="discovery-copy" onclick={copy}>Copy report</button>
    <p class="quiet">The report leaves out your accounts’ results.</p>
  {/if}
  <p class="quiet" role="status">{message}</p>
</details>
