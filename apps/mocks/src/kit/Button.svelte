<script>
  // SwiftUI: Button with .buttonStyle(.bordered | .borderedProminent | .glass | .glassProminent | .plain)
  // and Button(role: .destructive). `icon` is an SF Symbol name; `iconOnly` buttons need `label`.
  import Icon from "./Icon.svelte";

  /**
   * @type {{
   *   variant?: 'bordered'|'borderedProminent'|'glass'|'glassProminent'|'plain',
   *   destructive?: boolean, icon?: string, iconOnly?: boolean, label?: string, size?: 'small'|'regular'|'large',
   *   full?: boolean, disabled?: boolean, pressed?: boolean, filledIcon?: boolean, busy?: boolean,
   *   onclick?: (e: MouseEvent) => void, children?: import('svelte').Snippet, id?: string, tone?: 'tint'|'label',
   *   oncontextmenu?: (e: MouseEvent) => void, title?: string
   * }}
   */
  let {
    variant = "bordered",
    destructive = false,
    icon = "",
    iconOnly = false,
    label = "",
    size = "regular",
    full = false,
    disabled = false,
    pressed = undefined,
    filledIcon = false,
    busy = false,
    onclick,
    oncontextmenu,
    children,
    id,
    tone = "tint",
    title,
  } = $props();
</script>

<button
  {id}
  {title}
  class="btn {variant} {size}"
  class:destructive
  class:icon-only={iconOnly}
  class:full
  class:label-tone={tone === "label"}
  {disabled}
  aria-pressed={pressed}
  aria-label={iconOnly ? label : undefined}
  aria-busy={busy || undefined}
  {onclick}
  {oncontextmenu}
>
  {#if busy}
    <svg class="spin" viewBox="0 0 24 24" width="1.1em" height="1.1em" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 3a9 9 0 1 1-9 9" opacity=".9"/></svg>
  {:else if icon}
    <Icon name={icon} filled={filledIcon} />
  {/if}
  {#if !iconOnly}<span class="text">{@render children?.()}</span>{/if}
</button>

<style>
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.45em;
    min-height: var(--control-h);
    padding: 0 1.15em;
    border: 0;
    border-radius: var(--control-radius);
    font-weight: 600;
    font-size: 1em;
    cursor: default;
    color: var(--tint);
    background: transparent;
    white-space: nowrap;
    position: relative;
    transition: background 0.15s, transform 0.12s;
    -webkit-tap-highlight-color: transparent;
  }
  .btn:active:not(:disabled) {
    transform: scale(0.97);
    filter: brightness(0.94);
  }
  .btn:disabled {
    opacity: 0.4;
  }
  .full {
    width: 100%;
  }
  .small {
    min-height: 2.1em;
    padding: 0 0.9em;
    font-size: 0.9em;
  }
  .large {
    min-height: 3.1em;
    padding: 0 1.5em;
  }
  :global([data-idiom="mac"]) .btn.large {
    min-height: 2.4em;
  }
  .icon-only {
    width: var(--control-h);
    padding: 0;
  }
  .small.icon-only {
    width: 2.1em;
  }
  .bordered {
    background: var(--tint-soft);
  }
  .borderedProminent {
    background: var(--tint);
    color: var(--on-tint);
  }
  .glass {
    background: var(--glass);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    box-shadow: var(--glass-shadow), inset 0 0 0 0.5px var(--glass-edge), inset 0 1px 0 var(--glass-edge);
  }
  .glass.label-tone {
    color: var(--label);
  }
  .glassProminent {
    background: linear-gradient(180deg, color-mix(in srgb, var(--tint) 88%, #fff), var(--tint));
    color: var(--on-tint);
    box-shadow: 0 6px 18px color-mix(in srgb, var(--tint) 35%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.45);
  }
  .plain {
    padding: 0 0.4em;
  }
  .destructive {
    color: var(--red);
  }
  .destructive.bordered {
    background: color-mix(in srgb, var(--red) 14%, transparent);
  }
  .destructive.borderedProminent,
  .destructive.glassProminent {
    background: var(--red);
    color: #fff;
  }
  [aria-pressed="true"].bordered {
    background: var(--tint);
    color: var(--on-tint);
  }
  /* Pointer hover (iPad pointer, Mac): a soft overlay; touch screens never show it. */
  .btn:hover:not(:disabled):not(.glass):not(.glassProminent) {
    box-shadow: inset 0 0 0 99em var(--hover);
  }
  .glass:hover:not(:disabled),
  .glassProminent:hover:not(:disabled) {
    filter: brightness(0.97) saturate(1.1);
  }
  /* macOS: push buttons (NSButton .rounded), default button in the accent colour, glass toolbar items. */
  :global([data-idiom="mac"]) .btn {
    padding: 0 0.85em;
    font-weight: 400;
    min-height: 1.85em;
    border-radius: 0.5em;
    color: var(--label);
  }
  :global([data-idiom="mac"]) .btn.bordered {
    background: var(--push);
    box-shadow: 0 0.5px 1px rgba(0, 0, 0, 0.18), inset 0 0 0 0.5px var(--push-edge);
  }
  :global([data-idiom="mac"]) .btn.bordered:hover:not(:disabled) {
    box-shadow: 0 0.5px 1px rgba(0, 0, 0, 0.18), inset 0 0 0 0.5px var(--push-edge), inset 0 0 0 99em var(--hover);
  }
  :global([data-idiom="mac"]) .btn.borderedProminent,
  :global([data-idiom="mac"]) .btn.glassProminent {
    background: linear-gradient(180deg, color-mix(in srgb, var(--tint) 82%, #fff), var(--tint));
    color: #fff;
    font-weight: 500;
    box-shadow: 0 0.5px 1px rgba(0, 0, 0, 0.25), inset 0 0.5px 0 rgba(255, 255, 255, 0.4);
  }
  :global([data-idiom="mac"]) .btn.glass {
    border-radius: 2em;
    min-height: 2em;
    padding: 0 0.9em;
    color: var(--label);
    font-weight: 400;
  }
  :global([data-idiom="mac"]) .btn.glassProminent {
    border-radius: 2em;
  }
  :global([data-idiom="mac"]) .btn.icon-only {
    width: 2em;
    padding: 0;
  }
  :global([data-idiom="mac"]) .btn.glass.icon-only {
    width: 2.2em;
    min-height: 2.2em;
  }
  :global([data-idiom="mac"]) .btn.plain {
    padding: 0 0.5em;
    color: var(--tint);
  }
  :global([data-idiom="mac"]) .btn.plain.label-tone {
    color: var(--label);
  }
  :global([data-idiom="mac"]) .btn.plain:hover:not(:disabled) {
    background: var(--hover);
    box-shadow: none;
  }
  :global([data-idiom="mac"]) .btn:active:not(:disabled) {
    transform: none;
  }
  :global([data-idiom="mac"]) .btn.small {
    min-height: 1.6em;
    font-size: 0.92em;
  }
  :global([data-idiom="mac"]) .btn.destructive {
    color: var(--red);
  }
  :global([data-idiom="mac"]) .btn.destructive.borderedProminent {
    color: #fff;
  }
  .spin {
    animation: spin 0.9s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  .text {
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
