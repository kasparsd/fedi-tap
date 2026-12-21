<script>
  // Home Screen / Lock Screen context for the system-integration flows (Control Center, Action button).
  // Drawn by the system; here only a wallpaper with a Control Center panel.
  import { useWorld } from "../devices/context.js";
  import AppIcon from "../kit/AppIcon.svelte";
  import Icon from "../kit/Icon.svelte";

  const w = useWorld();
  const hold = $derived(w.ui.host === "control");
</script>

<div class="home" role="img" aria-label="Home Screen">
  <div class="grid" aria-hidden="true">
    {#each ["Safari", "Photos", "Mail", "Notes"] as n}<span class="ap"><i></i><em>{n}</em></span>{/each}
    <span class="ap"><AppIcon size="3.6em" /><em>FediTap</em></span>
  </div>
  {#if hold}
    <div class="cc" aria-label="Control Center">
      <span class="tile"><Icon name="icloud" size="1.4em" /></span>
      <span class="tile"><Icon name="globe" size="1.4em" /></span>
      <button class="tile feditap" onclick={() => { w.ui.host = "feditap"; w.ui.app.tab = "post"; }} aria-label="Write a post, FediTap">
        <Icon name="square.and.pencil" size="1.6em" />
        <span>Write a post</span>
      </button>
      <span class="tile"><Icon name="bolt" size="1.4em" /></span>
    </div>
  {/if}
</div>

<style>
  .home {
    position: absolute;
    inset: 0;
    background: radial-gradient(circle at 30% 20%, #6aa6ff, transparent 55%), linear-gradient(160deg, #3a56c4, #8e4fc8 60%, #e38ab0);
  }
  .grid {
    position: absolute;
    left: 1.2em;
    right: 1.2em;
    bottom: calc(var(--safe-bottom, 0px) + 5em);
    display: flex;
    gap: 1em;
    flex-wrap: wrap;
  }
  .ap {
    width: 3.6em;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25em;
    color: #fff;
  }
  .ap i {
    width: 3.6em;
    height: 3.6em;
    border-radius: 22.5%;
    background: rgba(255, 255, 255, 0.35);
  }
  .ap em {
    font-style: normal;
    font-size: 0.65em;
  }
  .cc {
    position: absolute;
    left: 1em;
    right: 1em;
    top: calc(var(--safe-top, 0px) + 1em);
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 0.7em;
    padding: 0.8em;
    border-radius: 2em;
    background: var(--glass);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    box-shadow: var(--glass-shadow), inset 0 0 0 0.5px var(--glass-edge);
  }
  .tile {
    min-height: 5.2em;
    border-radius: 1.5em;
    background: var(--fill);
    border: 0;
    display: flex;
    flex-direction: column;
    gap: 0.4em;
    align-items: center;
    justify-content: center;
    color: var(--label);
    font: inherit;
    font-size: 0.8em;
  }
  .feditap {
    background: var(--tint);
    color: #fff;
  }
</style>
