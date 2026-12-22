<script>
  // The gallery shell: flows on the left, the device in the centre, the current step on the right.
  // Keys: ← / → move between steps. Everything in the URL hash is linkable.
  import { onMount } from "svelte";
  import { FLOWS, GROUPS, stepsFor } from "../flows/index.js";
  import { timing } from "../model/world.svelte.js";
  import Mark from "../kit/Mark.svelte";
  import Stage from "./Stage.svelte";
  import ScreensIndex from "./ScreensIndex.svelte";
  import Notes from "./Notes.svelte";
  import { DT, go, initRouter, route } from "./router.svelte.js";

  initRouter();
  const flow = $derived(FLOWS.find((f) => f.id === route.flow) ?? FLOWS[0]);
  const steps = $derived(stepsFor(flow, route.device));
  const step = $derived(Math.min(route.step, steps.length));
  const cur = $derived(steps[step - 1]);
  const sizes = { iphone: [413, 872], ipad: [1216, 856], mac: [1280, 800] };

  $effect(() => {
    timing.instant = route.instant;
    document.documentElement.toggleAttribute("data-instant", route.instant);
    document.documentElement.dataset.gallery = route.theme;
  });

  /** @param {string} id */
  function pickFlow(id) {
    const f = FLOWS.find((x) => x.id === id);
    if (!f) return;
    go({ view: "flow", flow: id, step: 1, device: f.devices.includes(route.device) ? route.device : f.devices[0] });
  }
  /** @param {KeyboardEvent} e */
  function key(e) {
    const t = /** @type {HTMLElement} */ (e.target);
    if (t.closest("input, textarea, [role=dialog]")) return;
    if (route.view !== "flow") return;
    if (e.key === "ArrowRight" && step < steps.length) go({ step: step + 1 });
    if (e.key === "ArrowLeft" && step > 1) go({ step: step - 1 });
  }

  let avail = $state({ w: 800, h: 700 });
  /** @type {HTMLElement|undefined} */
  let stageEl = $state();
  onMount(() => {
    if (!stageEl) return;
    const ro = new ResizeObserver(([e]) => (avail = { w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(stageEl);
    return () => ro.disconnect();
  });
  const fit = $derived(
    route.bare ? 1 : Math.min(1, (avail.w - 48) / sizes[route.device][0], (avail.h - 48) / sizes[route.device][1]),
  );
  const key2 = $derived(`${route.flow}|${route.device}|${step}`);
</script>

<svelte:window onkeydown={key} />

{#if route.bare}
  <div class="bare" data-bare>
    {#key key2}
      <Stage flowId={flow.id} {step} device={route.device} theme={route.theme} dt={route.dt} />
    {/key}
  </div>
{:else}
  <div class="shell" data-gallery={route.theme}>
    <nav class="flows" aria-label="Flows">
      <h1><Mark size="1.25em" /> tap <span>native mocks</span></h1>
      <button class="idx" class:on={route.view === "screens"} onclick={() => go({ view: "screens" })}>All screens</button>
      {#each GROUPS as g}
        <h2>{g}</h2>
        {#each FLOWS.filter((f) => f.group === g) as f}
          <button class="flow" class:on={route.view === "flow" && f.id === flow.id} onclick={() => pickFlow(f.id)}>
            <b>{f.id}</b> {f.title}
          </button>
        {/each}
      {/each}
    </nav>

    <main class="center">
      <div class="controls" role="toolbar" aria-label="Preview options">
        <div class="seg" role="group" aria-label="Device">
          {#each ["iphone", "ipad", "mac"] as d}
            <button aria-pressed={route.device === d} disabled={route.view === "flow" && !flow.devices.includes(/** @type {any} */ (d))} onclick={() => go({ device: /** @type {any} */ (d), step: 1 })}>{{ iphone: "iPhone", ipad: "iPad", mac: "Mac" }[d]}</button>
          {/each}
        </div>
        <div class="seg" role="group" aria-label="Appearance">
          <button aria-pressed={route.theme === "light"} onclick={() => go({ theme: "light" })}>Light</button>
          <button aria-pressed={route.theme === "dark"} onclick={() => go({ theme: "dark" })}>Dark</button>
        </div>
        <div class="seg" role="group" aria-label="Dynamic Type" title={route.device === "mac" ? "The Mac does not use Dynamic Type: text size comes from the system’s display settings, so this is ignored." : "Dynamic Type: the text size the person chose in Settings › Display & Brightness › Text Size or Accessibility"}>
          {#each Object.keys(DT) as k}
            <button aria-pressed={route.dt === k} disabled={route.device === "mac"} onclick={() => go({ dt: /** @type {any} */ (k) })}>{{ default: "Default", xxxl: "xxxLarge", ax3: "AX3" }[k]}</button>
          {/each}
        </div>
      </div>
      {#if route.view === "screens"}
        <ScreensIndex />
      {:else}
        <div class="stage" bind:this={stageEl}>
          <div class="scaled" style:width="{sizes[route.device][0] * fit}px" style:height="{sizes[route.device][1] * fit}px">
            <div class="inner" style:transform="scale({fit})">
              {#key key2}
                <Stage
                  flowId={flow.id}
                  {step}
                  device={route.device}
                  theme={route.theme}
                  dt={route.dt}
                  advance
                  onadvance={(n) => go({ step: n })}
                />
              {/key}
            </div>
          </div>
        </div>
      {/if}
    </main>

    {#if route.view === "flow"}
      <aside class="panel" aria-label="Steps and notes">
        <header>
          <h2>{flow.id} · {flow.title}</h2>
          <p>{flow.summary}</p>
        </header>
        <ol class="steps">
          {#each steps as s, i}
            <li><button class:on={i + 1 === step} aria-current={i + 1 === step ? "step" : undefined} onclick={() => go({ step: i + 1 })}><i>{i + 1}</i> {s.title}</button></li>
          {/each}
        </ol>
        {#if cur}
          <section class="next" aria-label="What the person does next">
            <h3>Next</h3>
            <p>{cur.next}</p>
            <div class="nav">
              <button disabled={step <= 1} onclick={() => go({ step: step - 1 })}>← Back</button>
              <button disabled={step >= steps.length} onclick={() => go({ step: step + 1 })}>Next →</button>
            </div>
          </section>
          <Notes notes={cur.notes} />
        {/if}
      </aside>
    {/if}
  </div>
{/if}

<style>
  :global(html),
  :global(body) {
    margin: 0;
    height: 100%;
    background: #ececf0;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;
    color: #1c1c1e;
  }
  :global(html[data-gallery="dark"]),
  :global(html[data-gallery="dark"] body) {
    background: #17171a;
    color: #f2f2f7;
  }
  .bare {
    display: inline-block;
    padding: 0;
  }
  .shell {
    display: grid;
    grid-template-columns: 16.5em minmax(0, 1fr) 24em;
    height: 100vh;
    overflow: hidden;
  }
  .flows,
  .panel {
    overflow-y: auto;
    padding: 1em;
    box-sizing: border-box;
    background: rgba(255, 255, 255, 0.55);
    border-right: 1px solid rgba(128, 128, 128, 0.25);
    font-size: 14px;
  }
  .panel {
    border-right: 0;
    border-left: 1px solid rgba(128, 128, 128, 0.25);
  }
  [data-gallery="dark"] .flows,
  [data-gallery="dark"] .panel {
    background: rgba(40, 40, 46, 0.6);
  }
  h1 {
    font-size: 1.15em;
    margin: 0 0 0.8em;
  }
  h1 span {
    font-weight: 400;
    color: gray;
    font-size: 0.8em;
  }
  .flows h2 {
    margin: 1.1em 0 0.3em;
    font-size: 0.72em;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: gray;
  }
  button {
    font: inherit;
    color: inherit;
  }
  .flow,
  .idx,
  .steps button {
    display: block;
    width: 100%;
    text-align: left;
    padding: 0.45em 0.6em;
    border: 0;
    border-radius: 0.5em;
    background: transparent;
    cursor: pointer;
  }
  .flow:hover,
  .idx:hover,
  .steps button:hover {
    background: rgba(128, 128, 128, 0.15);
  }
  .flow.on,
  .idx.on,
  .steps button.on {
    background: #0a84ff;
    color: #fff;
  }
  .flow b {
    display: inline-block;
    min-width: 2.2em;
    opacity: 0.7;
  }
  button:focus-visible {
    outline: 2px solid #0a84ff;
    outline-offset: 2px;
  }
  .center {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .controls {
    display: flex;
    gap: 1em;
    flex-wrap: wrap;
    justify-content: center;
    padding: 0.8em;
    font-size: 13px;
  }
  .seg {
    display: inline-flex;
    padding: 2px;
    border-radius: 0.7em;
    background: rgba(128, 128, 128, 0.2);
  }
  .seg button {
    border: 0;
    border-radius: 0.55em;
    padding: 0.3em 0.8em;
    background: transparent;
    cursor: pointer;
  }
  .seg button[aria-pressed="true"] {
    background: #fff;
    color: #000;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
  }
  .seg button:disabled {
    opacity: 0.35;
    cursor: default;
  }
  .stage {
    flex: 1;
    min-height: 0;
    display: grid;
    place-items: center;
    overflow: hidden;
  }
  .scaled {
    position: relative;
  }
  .inner {
    transform-origin: 0 0;
    position: absolute;
    top: 0;
    left: 0;
  }
  .panel header h2 {
    margin: 0;
    font-size: 1.1em;
  }
  .panel header p {
    margin: 0.3em 0 1em;
    color: gray;
  }
  .steps {
    list-style: none;
    margin: 0 0 1em;
    padding: 0;
  }
  .steps i {
    display: inline-block;
    min-width: 1.5em;
    font-style: normal;
    opacity: 0.6;
  }
  .next {
    padding: 0.8em;
    border-radius: 0.8em;
    background: rgba(10, 132, 255, 0.12);
    margin-bottom: 1em;
  }
  .next h3 {
    margin: 0;
    font-size: 0.75em;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #0a84ff;
  }
  .next p {
    margin: 0.3em 0 0.6em;
    font-weight: 600;
  }
  .nav {
    display: flex;
    gap: 0.5em;
  }
  .nav button {
    flex: 1;
    padding: 0.35em;
    border-radius: 0.5em;
    border: 1px solid rgba(128, 128, 128, 0.4);
    background: transparent;
    cursor: pointer;
  }
  .nav button:disabled {
    opacity: 0.4;
  }
</style>
