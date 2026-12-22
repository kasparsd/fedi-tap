<script>
  // The Photos app in select mode, as the source of a photo share. Context only (system UI).
  import { useDevice, useWorld } from "../devices/context.js";
  import { PHOTOS } from "../model/fixtures.js";
  import Button from "../kit/Button.svelte";
  import Icon from "../kit/Icon.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Thumb from "../kit/Thumb.svelte";
  import Window from "../kit/Window.svelte";

  /** @type {{ overlays?: import('svelte').Snippet }} */
  let { overlays } = $props();
  const w = useWorld();
  const d = useDevice();
  const sel = $derived(w.ui.photosSelected);
  /** @param {number} id */
  function toggle(id) {
    w.ui.photosSelected = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id];
  }
</script>

{#if d.idiom === "mac"}
  <Window title="Photos — Recents">
    {#snippet toolbar()}
      <strong class="wt">Recents</strong>
      <Button variant="glass" tone="label" onclick={() => (w.ui.photosSelected = [])}>{sel.length ? "Deselect" : "Select"}</Button>
      <Button variant="glass" iconOnly icon="square.and.arrow.up" label="Share" tone="label" disabled={!sel.length} onclick={() => { w.ui.shareTarget = "photos"; w.ui.share = w.ui.share ? null : "system"; }} />
    {/snippet}
    <div class="grid wide mac">
      {#each PHOTOS as p}
        <button class="cell" class:on={sel.includes(p.id)} aria-pressed={sel.includes(p.id)} aria-label="Photo {p.id + 1}" onclick={() => toggle(p.id)}>
          <Thumb hue={p.hue} scene={p.scene} radius="0" />
          {#if sel.includes(p.id)}<span class="tick"><Icon name="checkmark" size="0.8em" /></span>{/if}
        </button>
      {/each}
    </div>
    {@render overlays?.()}
  </Window>
{:else}
<div class="photos">
  <NavigationBar title="Recents" large={d.sizeClass === "compact"}>
    {#snippet trailing()}<Button variant="glass" tone="label" onclick={() => (w.ui.photosSelected = [])}>{sel.length ? "Deselect" : "Select"}</Button>{/snippet}
  </NavigationBar>
  <div class="grid" class:wide={d.sizeClass === "regular"}>
    {#each PHOTOS as p}
      <button class="cell" class:on={sel.includes(p.id)} aria-pressed={sel.includes(p.id)} aria-label="Photo {p.id + 1}" onclick={() => toggle(p.id)}>
        <Thumb hue={p.hue} scene={p.scene} radius="0" />
        {#if sel.includes(p.id)}<span class="tick"><Icon name="checkmark" size="0.8em" /></span>{/if}
      </button>
    {/each}
  </div>
  <div class="bar">
    <span class="count">{sel.length ? `${sel.length} ${sel.length === 1 ? "Photo" : "Photos"} Selected` : "Select Items"}</span>
    <Button variant="plain" iconOnly icon="square.and.arrow.up" label="Share" disabled={!sel.length} onclick={() => { w.ui.shareTarget = "photos"; w.ui.share = "system"; }} />
  </div>
</div>
{/if}

<style>
  .photos {
    position: absolute;
    inset: 0;
    background: var(--bg);
    display: flex;
    flex-direction: column;
  }
  .grid {
    flex: 1;
    min-height: 0;
    overflow: hidden;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 2px;
    align-content: start;
  }
  .grid.mac {
    position: absolute;
    inset: 0;
    grid-template-columns: repeat(7, 1fr);
    overflow: auto;
  }
  .wt {
    flex: 1;
    padding-left: 0.4em;
    font-size: 1.15em;
  }
  .grid.wide {
    grid-template-columns: repeat(8, 1fr);
  }
  .cell {
    position: relative;
    padding: 0;
    border: 0;
    aspect-ratio: 1;
    overflow: hidden;
    background: none;
  }
  .cell.on {
    opacity: 0.85;
  }
  .tick {
    position: absolute;
    right: 0.3em;
    bottom: 0.3em;
    width: 1.5em;
    height: 1.5em;
    border-radius: 50%;
    background: var(--tint);
    color: #fff;
    display: grid;
    place-items: center;
    box-shadow: 0 0 0 2px #fff;
  }
  .bar {
    position: absolute;
    left: 0.8em;
    right: 0.8em;
    bottom: calc(var(--safe-bottom, 0px) - 0.6em);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.3em 0.6em 0.3em 1.2em;
    border-radius: 2em;
    background: var(--glass);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    box-shadow: var(--glass-shadow), inset 0 0 0 0.5px var(--glass-edge);
  }
  .count {
    font-size: 0.9em;
    font-weight: 600;
  }
</style>
