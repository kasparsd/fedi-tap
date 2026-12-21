<script>
  // SwiftUI: NavigationSplitView { List(selection:) { Section("…") { Label … } }.listStyle(.sidebar) } detail: { … }.
  // iPadOS 26: a floating Liquid Glass panel with rounded corners next to the content, items with a rounded
  // selection, pointer hover. macOS 26: the window's translucent source list under the traffic lights, 13 pt rows.
  // Both read the idiom; the screens pass the same sections.
  import { useDevice } from "../devices/context.js";
  import Icon from "./Icon.svelte";
  import Mark from "./Mark.svelte";

  /** @type {{ id: string, label: string, icon: string, badge?: string, shortcut?: string }} */
  let _item;
  /**
   * @type {{
   *   title?: string, sections: { header?: string, items: typeof _item[] }[], value: string,
   *   onselect: (id: string) => void, footer?: import('svelte').Snippet
   * }}
   */
  let { title = "FediTap", sections, value, onselect, footer } = $props();
  const d = useDevice();
</script>

<aside class="side" class:mac={d.idiom === "mac"} aria-label={title}>
  {#if d.idiom === "mac"}<div class="lights-room" aria-hidden="true"></div>{:else}
    <h2 class="title"><Mark size="1.3em" /> tap</h2>
  {/if}
  <nav>
    {#each sections as sec}
      <div class="sec">
        {#if sec.header}<h3>{sec.header}</h3>{/if}
        {#each sec.items as it}
          <button class="item" class:sel={it.id === value} aria-current={it.id === value ? "page" : undefined} title={it.shortcut ? `${it.label} (${it.shortcut})` : undefined} onclick={() => onselect(it.id)}>
            <Icon name={it.icon} />
            <span>{it.label}</span>
            {#if it.badge}<span class="badge">{it.badge}</span>{/if}
          </button>
        {/each}
      </div>
    {/each}
  </nav>
  <div class="foot">{@render footer?.()}</div>
</aside>

<style>
  .side {
    position: relative;
    z-index: 3;
    width: 17em;
    flex: none;
    display: flex;
    flex-direction: column;
    margin: calc(var(--safe-top, 0px) + 0.3em) 0 0.5em 0.5em;
    padding: 0.9em 0.6em 0.7em;
    box-sizing: border-box;
    border-radius: 1.7em;
    background: var(--glass-strong);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    box-shadow: var(--glass-shadow), inset 0 0 0 0.5px var(--glass-edge);
  }
  .side.mac {
    width: 14.5em;
    margin: 0;
    padding: 0 0.6em 0.6em;
    border-radius: 0;
    background: var(--sidebar);
    box-shadow: inset -0.5px 0 0 var(--sep);
  }
  .lights-room {
    height: 3.5em;
    flex: none;
  }
  .title {
    margin: 0 0 0.8em;
    padding: 0 0.7em;
    font-size: 1.15em;
    letter-spacing: -0.01em;
    display: flex;
    align-items: center;
    gap: 0.15em;
  }
  nav {
    display: flex;
    flex-direction: column;
    gap: 0.9em;
  }
  .sec {
    display: flex;
    flex-direction: column;
    gap: 0.15em;
  }
  h3 {
    margin: 0 0 0.2em;
    padding: 0 0.8em;
    font-size: 0.8em;
    font-weight: 600;
    color: var(--label2);
  }
  .item {
    display: flex;
    align-items: center;
    gap: 0.7em;
    min-height: 2.6em;
    padding: 0 0.8em;
    border: 0;
    border-radius: 1.3em;
    background: transparent;
    font: inherit;
    text-align: left;
    color: var(--label);
  }
  .item :global(svg) {
    color: var(--tint);
  }
  .item:hover:not(.sel) {
    background: var(--hover);
  }
  .item.sel {
    background: var(--tint-soft);
    font-weight: 600;
  }
  .mac .item {
    min-height: 1.95em;
    border-radius: 0.5em;
    gap: 0.6em;
    font-weight: 400;
  }
  .mac .item.sel {
    background: var(--fill);
    font-weight: 500;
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
