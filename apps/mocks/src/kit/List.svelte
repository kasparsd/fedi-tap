<script>
  // SwiftUI: List { Section { … } } with .listStyle(.insetGrouped). Scrolls; the grouped
  // background fills behind translucent bars (use as the scrolling body of a screen).
  /** @type {{ children?: import('svelte').Snippet, label?: string }} */
  import { useDevice } from "../devices/context.js";
  let { children, label = "" } = $props();
  const d = useDevice();
</script>

<!-- On wide windows the content keeps a readable column instead of stretching edge to edge. -->
<div class="list" class:readable={d.sizeClass === "regular"} role="group" aria-label={label || undefined}>{@render children?.()}</div>

<style>
  .list.readable > :global(*) {
    max-width: 46em;
    margin-left: auto;
    margin-right: auto;
  }
  .list {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    background: var(--bg-grouped);
    padding: 0.6em 0 var(--list-bottom, 1em);
  }
</style>
