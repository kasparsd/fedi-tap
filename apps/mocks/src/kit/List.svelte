<script>
  // SwiftUI: List { Section { … } } with .listStyle(.insetGrouped). Scrolls; the grouped
  // background fills behind translucent bars (use as the scrolling body of a screen).
  /** @type {{ children?: import('svelte').Snippet, label?: string }} */
  let { children, label = "" } = $props();
</script>

<div class="list" role="group" aria-label={label || undefined}>{@render children?.()}</div>

<style>
  .list {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    background: var(--bg-grouped);
    padding: 0.6em 0 var(--list-bottom, 1em);
  }
</style>
