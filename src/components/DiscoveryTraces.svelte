<script>
  // What discovery tries for the link on screen, route by route. Mounted when the traces are open, it runs
  // each route again and lists its requests.
  import { onDestroy, onMount } from "svelte";
  import { failureLine, probes, report } from "../lib/debug/probes.js";
  import { traced } from "../lib/debug/trace.js";
  import { app, readAs } from "../state.svelte.js";
  import Exchange from "./Exchange.svelte";

  let { href } = $props();

  let results = $state([]);
  let running = $state(true);
  let gone = false;
  let message = $state("");

  // Another link was opened: what is left to try is not wanted.
  onDestroy(() => (gone = true));

  onMount(async () => {
    // One at a time, so each request is listed under the probe that made it.
    for (const probe of probes(href, $state.snapshot(app.accounts), readAs)) {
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
  });

  async function copy() {
    try {
      await navigator.clipboard.writeText(report(href, results, $state.snapshot(app.accounts)));
      message = "Report copied.";
    } catch {
      message = "Couldn’t copy. Select the results instead.";
    }
  }
</script>

<p class="quiet">
  Each way of finding what the link is. It asks the link’s own site, your server for each connected
  account, and Bluesky’s card service when the browser can’t read the page.
</p>

{#each results as result (result.id)}
  <section class="card probe" data-probe={result.id} data-state={result.state}>
    <h3>{result.title}</h3>
    <p><strong>{{ running: "Checking…", found: "Found", nothing: "Nothing", failed: "Failed" }[result.state]}</strong></p>
    {#each result.lines as line}<p>{line}</p>{/each}
    {#each result.requests as request (request.seq)}
      <Exchange {request} />
    {/each}
  </section>
{/each}

{#if results.length && !running}
  <button type="button" id="discovery-copy" onclick={copy}>Copy report</button>
  <p class="quiet">The report has public requests only, none for your accounts.</p>
{/if}
<p class="quiet" role="status">{message}</p>
