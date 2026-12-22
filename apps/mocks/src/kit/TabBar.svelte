<script>
  // SwiftUI: TabView(selection:) { Tab("Open", systemImage:…, value:…) { … } } — in iOS 26 the tab bar
  // floats as a Liquid Glass capsule above the content and the selected tab sits in a glass lens.
  import Icon from "./Icon.svelte";

  /** @type {{ items: { id: string, label: string, icon: string }[], value: string, onselect: (id: string) => void }} */
  let { items, value, onselect } = $props();
</script>

<nav class="tabs" aria-label="Sections">
  {#each items as it}
    <button class="tab" class:sel={it.id === value} aria-current={it.id === value ? "page" : undefined} onclick={() => onselect(it.id)}>
      <Icon name={it.icon} size="1.45em" filled={it.id === value} />
      <span>{it.label}</span>
    </button>
  {/each}
</nav>

<style>
  .tabs {
    position: absolute;
    left: 0.9em;
    right: 0.9em;
    bottom: calc(var(--safe-bottom, 0px) - 0.9em);
    z-index: 30;
    display: flex;
    gap: 0.15em;
    padding: 0.3em;
    border-radius: 3em;
    background: var(--glass);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    box-shadow: var(--glass-shadow), inset 0 0 0 0.5px var(--glass-edge);
  }
  .tab {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.1em;
    padding: 0.45em 0.2em 0.35em;
    border: 0;
    border-radius: 2.6em;
    background: transparent;
    font-size: 0.68em;
    font-weight: 500;
    color: var(--label2);
  }
  .tab.sel {
    color: var(--tint);
    background: var(--fill2);
    box-shadow: inset 0 0 0 0.5px var(--glass-edge);
  }
</style>
