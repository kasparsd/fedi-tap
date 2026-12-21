<script>
  // One pane of an iPad Split View or Slide Over: it gets its own size class from its width (regular above about
  // 680 pt, compact below), the way SwiftUI's `horizontalSizeClass` follows the window, not the screen.
  import { provideDevice } from "./context.js";

  /** @type {{ width: number, sizeClass: 'compact'|'regular', label?: string, children?: import('svelte').Snippet }} */
  let { width, sizeClass, label = "", children } = $props();
  provideDevice(() => ({ device: "ipad", idiom: "touch", sizeClass }));
</script>

<div class="pane" role="group" aria-label={label} style:width="{width}px" data-size={sizeClass}>
  {@render children?.()}
</div>

<style>
  .pane {
    --safe-top: 0px;
    --safe-bottom: 12px;
    position: relative;
    flex: none;
    height: 100%;
    overflow: hidden;
    border-radius: 22px;
    background: var(--bg);
    box-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.18);
    isolation: isolate;
    contain: paint;
  }
</style>
