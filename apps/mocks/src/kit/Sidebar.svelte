<script>
  // SwiftUI: NavigationSplitView { List(selection:) { … }.listStyle(.sidebar) } detail: { … }.
  // On iPad the sidebar is a floating glass column; on the Mac it is the translucent window sidebar.
  // Basic for now; the iPad/Mac polish pass adds sections, collapse and pointer hover.
  import Icon from "./Icon.svelte";

  /** @type {{ title?: string, items: { id: string, label: string, icon: string, badge?: string }[], value: string, onselect: (id: string) => void, footer?: import('svelte').Snippet }} */
  let { title = "FediTap", items, value, onselect, footer } = $props();
</script>

<aside class="side" aria-label={title}>
  <h2 class="title"><abbr title="fedi">⁂</abbr>tap</h2>
  <nav>
    {#each items as it}
      <button class="item" class:sel={it.id === value} aria-current={it.id === value ? "page" : undefined} onclick={() => onselect(it.id)}>
        <Icon name={it.icon} />
        <span>{it.label}</span>
        {#if it.badge}<span class="badge">{it.badge}</span>{/if}
      </button>
    {/each}
  </nav>
  <div class="foot">{@render footer?.()}</div>
</aside>

<style>
  .side {
    width: 17em;
    flex: none;
    display: flex;
    flex-direction: column;
    padding: calc(var(--safe-top, 0px) + 0.8em) 0.7em 0.8em;
    box-sizing: border-box;
    background: var(--glass);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    border-right: 0.5px solid var(--sep);
  }
  :global([data-idiom="mac"]) .side {
    width: 14em;
    padding-top: 2.6em;
  }
  .title {
    margin: 0 0 0.8em;
    padding: 0 0.7em;
    font-size: 1.15em;
    letter-spacing: -0.01em;
  }
  .title abbr {
    text-decoration: none;
  }
  nav {
    display: flex;
    flex-direction: column;
    gap: 0.15em;
  }
  .item {
    display: flex;
    align-items: center;
    gap: 0.7em;
    min-height: 2.5em;
    padding: 0 0.8em;
    border: 0;
    border-radius: 0.8em;
    background: transparent;
    font: inherit;
    text-align: left;
    color: var(--label);
  }
  .item :global(svg) {
    color: var(--tint);
  }
  .item.sel {
    background: var(--tint-soft);
    font-weight: 600;
  }
  :global([data-idiom="mac"]) .item {
    min-height: 1.9em;
    border-radius: 0.45em;
  }
  .badge {
    margin-left: auto;
    color: var(--label2);
    font-size: 0.85em;
  }
  .foot {
    margin-top: auto;
  }
</style>
