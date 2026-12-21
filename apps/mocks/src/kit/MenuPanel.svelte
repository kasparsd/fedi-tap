<script>
  // The floating panel shared by Menu and ContextMenu: a Liquid Glass list of actions.
  // SwiftUI: the content of Menu { Button… ; Divider() ; Picker… } / .contextMenu { … }.
  import Icon from "./Icon.svelte";

  /** @typedef {{ label?: string, subtitle?: string, icon?: string, onselect?: () => void, destructive?: boolean, checked?: boolean, divider?: boolean, disabled?: boolean, header?: string }} MenuItem */
  /** @type {{ items: MenuItem[], onclose?: () => void, align?: 'start'|'end', up?: boolean, label?: string }} */
  let { items, onclose, align = "end", up = false, label = "Menu" } = $props();

  /** @param {MenuItem} item */
  function pick(item) {
    onclose?.();
    item.onselect?.();
  }
</script>

<div class="panel" class:start={align === "start"} class:up role="menu" aria-label={label}>
  {#each items as item}
    {#if item.divider}
      <hr />
    {:else if item.header}
      <div class="head">{item.header}</div>
    {:else}
      <button class="item" class:destructive={item.destructive} role="menuitem" disabled={item.disabled} onclick={() => pick(item)}>
        <span class="mark">{#if item.checked}<Icon name="checkmark" size="0.95em" />{/if}</span>
        <span class="txt">
          <span>{item.label}</span>
          {#if item.subtitle}<span class="sub">{item.subtitle}</span>{/if}
        </span>
        {#if item.icon}<Icon name={item.icon} />{/if}
      </button>
    {/if}
  {/each}
</div>

<style>
  .panel {
    position: absolute;
    z-index: 60;
    top: calc(100% + 0.4em);
    right: 0;
    min-width: 15em;
    max-width: 22em;
    padding: 0.35em;
    border-radius: 1.3em;
    background: var(--glass-strong);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    box-shadow: 0 12px 36px rgba(0, 0, 0, 0.22), inset 0 0 0 0.5px var(--glass-edge);
    color: var(--label);
    text-align: left;
    font-weight: 400;
    white-space: normal;
  }
  :global([data-idiom="mac"]) .panel {
    border-radius: 0.7em;
    min-width: 13em;
  }
  .panel.start {
    right: auto;
    left: 0;
  }
  .panel.up {
    top: auto;
    bottom: calc(100% + 0.4em);
  }
  .item {
    display: flex;
    align-items: center;
    gap: 0.5em;
    width: 100%;
    min-height: 2.5em;
    padding: 0.3em 0.8em 0.3em 0.4em;
    border: 0;
    background: transparent;
    border-radius: 0.9em;
    text-align: left;
    font: inherit;
  }
  :global([data-idiom="mac"]) .item {
    min-height: 1.8em;
    border-radius: 0.4em;
  }
  .item:hover:not(:disabled),
  .item:focus-visible {
    background: var(--fill);
  }
  .item:disabled {
    opacity: 0.4;
  }
  .destructive {
    color: var(--red);
  }
  .mark {
    width: 1.2em;
    flex: none;
    color: var(--tint);
  }
  .txt {
    flex: 1;
    display: flex;
    flex-direction: column;
  }
  .sub {
    font-size: 0.8em;
    color: var(--label2);
  }
  hr {
    border: 0;
    height: 0.4em;
    margin: 0.2em -0.35em;
    background: var(--fill2);
  }
  .head {
    padding: 0.5em 0.9em 0.2em;
    font-size: 0.8em;
    color: var(--label2);
  }
</style>
