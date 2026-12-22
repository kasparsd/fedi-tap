<script>
  // SwiftUI: Toggle(_:isOn:) — the green switch. Use inside a Row's trailing snippet.
  /** @type {{ checked?: boolean, label: string, onchange?: (v: boolean) => void }} */
  let { checked = $bindable(false), label, onchange } = $props();
</script>

<button
  class="switch"
  class:on={checked}
  role="switch"
  aria-checked={checked}
  aria-label={label}
  onclick={() => {
    checked = !checked;
    onchange?.(checked);
  }}
>
  <span class="knob"></span>
</button>

<style>
  .switch {
    flex: none;
    width: 3.1em;
    height: 1.9em;
    border: 0;
    padding: 0.15em;
    border-radius: 1em;
    background: var(--fill);
    transition: background 0.2s;
    display: flex;
    align-items: center;
  }
  .switch.on {
    background: var(--green);
  }
  :global([data-idiom="mac"]) .switch.on {
    background: var(--tint);
  }
  .knob {
    width: 1.6em;
    height: 1.6em;
    border-radius: 50%;
    background: var(--on-tint);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
    transition: transform 0.2s;
  }
  :global([data-idiom="mac"]) .switch {
    width: 2.6em;
    height: 1.5em;
    padding: 0.12em;
  }
  :global([data-idiom="mac"]) .knob {
    width: 1.26em;
    height: 1.26em;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
  }
  :global([data-idiom="mac"]) .on .knob {
    transform: translateX(1.1em);
  }
  .on .knob {
    transform: translateX(1.2em);
  }
</style>
