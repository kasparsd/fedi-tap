<script>
  // SwiftUI: Picker(_:selection:) { … } .pickerStyle(.menu): a title, the current value in tint with the
  // up/down chevrons, opening a Menu with a checkmark on the selection.
  import Icon from "./Icon.svelte";
  import Menu from "./Menu.svelte";

  /** @type {{ label: string, value: string, options: { id: string, label: string, subtitle?: string, disabled?: boolean }[], onchange: (id: string) => void, icon?: string, inline?: boolean }} */
  let { label, value, options, onchange, icon = "", inline = false } = $props();
  const current = $derived(options.find((o) => o.id === value)?.label ?? value);
</script>

<Menu
  {label}
  full={!inline}
  items={options.map((o) => ({ label: o.label, subtitle: o.subtitle, disabled: o.disabled, checked: o.id === value, onselect: () => onchange(o.id) }))}
>
  {#snippet trigger({ toggle, open })}
    <button class="picker" class:inline aria-haspopup="menu" aria-expanded={open} onclick={toggle}>
      {#if icon}<span class="lead"><Icon name={icon} /></span>{/if}
      <span class="l">{label}</span>
      <span class="v">{current}<Icon name="chevron.up.chevron.down" size="0.85em" /></span>
    </button>
  {/snippet}
</Menu>

<style>
  .picker {
    display: flex;
    align-items: center;
    gap: 0.6em;
    width: 100%;
    min-height: var(--row-h);
    padding: 0.4em 1em;
    box-sizing: border-box;
    border: 0;
    background: transparent;
    font: inherit;
    text-align: left;
  }
  .picker.inline {
    width: auto;
    padding: 0 0.7em;
    min-height: 2.2em;
    border-radius: 2em;
    background: var(--fill2);
  }
  .lead {
    color: var(--tint);
    display: inline-flex;
  }
  .l {
    flex: 1;
  }
  .inline .l {
    flex: none;
    color: var(--label2);
  }
  .v {
    display: inline-flex;
    align-items: center;
    gap: 0.35em;
    color: var(--tint);
  }
  .inline .v {
    color: var(--label);
  }
</style>
