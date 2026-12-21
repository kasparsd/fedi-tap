<script>
  // The floating panel used by Menu: a Liquid Glass list of actions.
  // SwiftUI: the content of Menu { Button… ; Divider() ; Picker… } / .contextMenu { … }.
  import { untrack } from "svelte";
  import Icon from "./Icon.svelte";
  import Self from "./MenuPanel.svelte";

  /** @typedef {{ label?: string, subtitle?: string, icon?: string, onselect?: () => void, destructive?: boolean, checked?: boolean, divider?: boolean, disabled?: boolean, header?: string, shortcut?: string, sub?: MenuItem[], open?: boolean, hot?: boolean }} MenuItem */
  /** @type {{ items: MenuItem[], onclose?: () => void, align?: 'start'|'end', up?: boolean, label?: string, inline?: boolean }} */
  let { items, onclose, align = "end", up = false, label = "Menu", inline = false } = $props();

  /** Which submenu is open (a macOS menu opens it on hover; here a click or the item's `open`). */
  let openSub = $state(untrack(() => items.find((i) => i.open)?.label ?? ""));

  /** @param {MenuItem} item */
  function pick(item) {
    if (item.sub) {
      openSub = openSub === item.label ? "" : (item.label ?? "");
      return;
    }
    onclose?.();
    item.onselect?.();
  }
</script>

<div class="panel" class:start={align === "start"} class:up class:inline role="menu" aria-label={label}>
  {#each items as item}
    {#if item.divider}
      <hr />
    {:else if item.header}
      <div class="head">{item.header}</div>
    {:else}
      <div class="wrap">
        <button
          class="item"
          class:destructive={item.destructive}
          class:hot={item.hot || openSub === item.label}
          role="menuitem"
          aria-haspopup={item.sub ? "menu" : undefined}
          aria-expanded={item.sub ? openSub === item.label : undefined}
          disabled={item.disabled}
          onclick={() => pick(item)}
        >
          <span class="mark">{#if item.checked}<Icon name="checkmark" size="0.95em" />{/if}</span>
          <span class="txt">
            <span>{item.label}</span>
            {#if item.subtitle}<span class="sub">{item.subtitle}</span>{/if}
          </span>
          {#if item.shortcut}<span class="kbd">{item.shortcut}</span>{/if}
          {#if item.sub}<Icon name="chevron.right" size="0.8em" />{:else if item.icon}<Icon name={item.icon} />{/if}
        </button>
        {#if item.sub && openSub === item.label}
          <div class="subpanel"><Self items={item.sub} {onclose} {label} inline /></div>
        {/if}
      </div>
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
  .panel.inline {
    position: static;
    min-width: 0;
  }
  .wrap {
    position: relative;
  }
  .subpanel {
    position: absolute;
    z-index: 2;
    left: calc(100% - 0.1em);
    top: -0.45em;
    min-width: 13em;
    border-radius: 0.7em;
    background: var(--menu, var(--glass-strong));
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    box-shadow: 0 10px 34px rgba(0, 0, 0, 0.28), inset 0 0 0 0.5px var(--glass-edge);
  }
  .kbd {
    color: var(--label2);
    font-size: 0.95em;
    letter-spacing: 0.04em;
    padding-left: 1.4em;
  }
  :global([data-idiom="mac"]) .panel {
    border-radius: 0.7em;
    min-width: 13em;
    padding: 0.3em;
    background: var(--menu);
  }
  :global([data-idiom="mac"]) .item.hot,
  :global([data-idiom="mac"]) .item:hover:not(:disabled) {
    background: var(--tint);
    color: var(--on-tint);
  }
  :global([data-idiom="mac"]) .item.hot .kbd,
  :global([data-idiom="mac"]) .item:hover .kbd,
  :global([data-idiom="mac"]) .item.hot .mark,
  :global([data-idiom="mac"]) .item:hover .mark {
    color: var(--on-tint);
  }
  :global([data-idiom="mac"]) .txt {
    white-space: nowrap;
  }
  :global([data-idiom="mac"]) .panel {
    max-width: none;
  }
  :global([data-idiom="mac"]) .item {
    padding: 0.2em 0.6em 0.2em 0.3em;
    min-height: 1.75em;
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
  :global([data-idiom="mac"]) hr {
    height: 1px;
    margin: 0.3em 0.5em;
    background: var(--sep);
  }
  .head {
    padding: 0.5em 0.9em 0.2em;
    font-size: 0.8em;
    color: var(--label2);
  }
</style>
