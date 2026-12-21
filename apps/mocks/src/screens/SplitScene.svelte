<script>
  // iPad Split View: Safari (regular width) beside FediTap (compact width, so it shows its tab bar, as on an iPhone).
  // Each pane is its own window with its own size class; the Share card and the share popover present over the
  // pane that started them (Safari), and a link dragged from Safari's address field drops onto the FediTap pane.
  // SwiftUI: nothing to write; the app just adapts to the size class it is given (that is the point of this scene).
  import Pane from "../devices/Pane.svelte";
  import AppHome from "./AppHome.svelte";
  import SafariHost from "./SafariHost.svelte";

  /** @type {{ overlays: import('svelte').Snippet }} */
  let { overlays } = $props();
</script>

<div class="split">
  <Pane width={716} sizeClass="regular" label="Safari">
    <SafariHost {overlays} />
    {@render overlays()}
  </Pane>
  <div class="grab" aria-hidden="true"><i></i></div>
  <Pane width={440} sizeClass="compact" label="FediTap">
    <AppHome />
  </Pane>
</div>

<style>
  .split {
    position: absolute;
    inset: 0;
    padding: 26px 6px 8px;
    box-sizing: border-box;
    display: flex;
    align-items: stretch;
    background: color-mix(in srgb, var(--label) 14%, var(--bg));
  }
  .grab {
    width: 16px;
    flex: none;
    display: grid;
    place-items: center;
  }
  .grab i {
    width: 4px;
    height: 44px;
    border-radius: 2px;
    background: var(--label3);
  }
</style>
