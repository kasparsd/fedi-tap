<script>
  // Every step of every flow for the chosen device, in a grid, for review. Thumbnails are live, read-only
  // Stages (one World each) mounted only when scrolled into view. Click one to open it.
  import { FLOWS, stepsFor } from "../flows/index.js";
  import Stage from "./Stage.svelte";
  import { go, route } from "./router.svelte.js";

  const size = { iphone: [413, 872, 0.3], ipad: [1216, 856, 0.19], mac: [1280, 800, 0.18] };
  const dims = $derived(size[route.device]);

  /** Mount children only when visible. @param {HTMLElement} node @param {(v: boolean) => void} set */
  function visible(node, set) {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (set(true), io.disconnect()), { rootMargin: "300px" });
    io.observe(node);
    return { destroy: () => io.disconnect() };
  }
  /** @type {Record<string, boolean>} */
  let shown = $state({});
</script>

<div class="idx">
  {#each FLOWS.filter((f) => f.devices.includes(route.device)) as f}
    <section>
      <h2>{f.id} · {f.title}</h2>
      <div class="grid">
        {#each stepsFor(f, route.device) as s, i}
          {@const k = `${f.id}-${i}-${route.device}-${route.theme}-${route.dt}`}
          <button class="card" onclick={() => go({ view: "flow", flow: f.id, step: i + 1 })} aria-label="{f.id} step {i + 1}: {s.title}">
            <div class="thumb" style:width="{dims[0] * dims[2]}px" style:height="{dims[1] * dims[2]}px" use:visible={(v) => (shown[k] = v)}>
              {#if shown[k]}
                <div class="s" style:transform="scale({dims[2]})" inert>
                  <Stage flowId={f.id} step={i + 1} device={route.device} theme={route.theme} dt={route.dt} />
                </div>
              {/if}
            </div>
            <span class="cap"><b>{i + 1}</b> {s.title}</span>
          </button>
        {/each}
      </div>
    </section>
  {/each}
</div>

<style>
  .idx {
    flex: 1;
    overflow: auto;
    padding: 0 1.2em 2em;
  }
  h2 {
    font-size: 0.95em;
    margin: 1.4em 0 0.6em;
  }
  .grid {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 1em;
  }
  .card {
    border: 0;
    background: transparent;
    padding: 0;
    text-align: left;
    font: inherit;
    color: inherit;
    cursor: pointer;
  }
  .thumb {
    position: relative;
    overflow: hidden;
    border-radius: 0.6em;
  }
  .s {
    transform-origin: 0 0;
    position: absolute;
    top: 0;
    left: 0;
  }
  .cap {
    display: block;
    margin-top: 0.3em;
    font-size: 12px;
    max-width: 160px;
  }
  .card:focus-visible {
    outline: 2px solid #0a84ff;
    outline-offset: 3px;
  }
</style>
