<script module>
  // `?debug` opens the traces once, not again for every link opened afterwards.
  let asked = new URLSearchParams(location.search).has("debug");
</script>

<script>
  // Under a disclosure: every request the app has made since the page opened, and, for the link on screen,
  // what each way of discovering it finds.
  import { purpose } from "../lib/debug/probes.js";
  import { clear, DISCOVERY, entries, subscribe } from "../lib/debug/trace.js";
  import DiscoveryTraces from "./DiscoveryTraces.svelte";
  import Exchange from "./Exchange.svelte";

  let { href = "" } = $props();

  // Each part has its own toggle: reading the requests asks for nothing, discovery runs its routes.
  let open = $state(asked);
  let reading = $state(asked);
  let discovering = $state(asked);
  asked = false;
  let groups = $state.raw([]);
  // Which requests are unfolded: only those are drawn.
  let unfolded = $state({});
  // The link discovery last ran for, so that closing its toggle keeps the results.
  let ran = $state("");
  $effect(() => {
    if (open && discovering) ran = href;
  });

  $effect(() => {
    if (!open || !reading) return;
    let queued = false;
    let stopped = false;
    const update = () => {
      queued = false;
      if (stopped) return;
      // One group for each action, newest first; its requests in the order they were made. Discovery's
      // own are listed above, under their routes.
      const found = new Map();
      for (const entry of entries()) {
        if (entry.group.title === DISCOVERY) continue;
        const group = found.get(entry.group.id) ?? { ...entry.group, at: entry.at, requests: [] };
        group.requests.push({ ...entry });
        found.set(group.id, group);
      }
      groups = [...found.values()].reverse();
    };
    update();
    const stop = subscribe(() => {
      if (!queued) queueMicrotask(update);
      queued = true;
    });
    return () => {
      stopped = true;
      stop();
    };
  });
</script>

<details id="traces" {open} ontoggle={(event) => (open = event.currentTarget.open)}>
  <summary>Traces</summary>
  {#if href}
    <details
      id="traces-discovery"
      open={discovering}
      ontoggle={(event) => (discovering = event.currentTarget.open)}
    >
      <summary>Discovery of this link</summary>
      <!-- Once run, it stays; another link starts it over, when open. -->
      {#if open && (discovering || ran === href)}{#key href}<DiscoveryTraces {href} />{/key}{/if}
    </details>
  {/if}

  <details id="traces-requests" open={reading} ontoggle={(event) => (reading = event.currentTarget.open)}>
    <summary>Requests</summary>
    <p class="quiet">
      What this page has asked since it opened, grouped by action, newest first. Kept on this screen only,
      and gone when the page closes.
    </p>
    {#each groups as group (group.id)}
      <section class="action">
        <h4>{group.title} <span class="quiet">{new Date(group.at).toLocaleTimeString()}</span></h4>
        {#each group.requests as request (request.seq)}
          <details
            class="request"
            ontoggle={(event) => (unfolded[request.seq] = event.currentTarget.open)}
          >
            <summary>
              {purpose(request)}
              <span class="quiet">{request.failed ?? request.status ?? "…"} · {new URL(request.url, location.href).host}</span>
            </summary>
            {#if unfolded[request.seq]}<Exchange {request} heading={false} />{/if}
          </details>
        {/each}
      </section>
    {:else}
      <p class="quiet">No requests yet.</p>
    {/each}
    {#if groups.length}<button type="button" id="traces-clear" onclick={clear}>Clear requests</button>{/if}
  </details>
</details>
