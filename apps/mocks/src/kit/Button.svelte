<script>
  // SwiftUI: Button with .buttonStyle(.bordered | .borderedProminent | .glass | .glassProminent | .plain)
  // and Button(role: .destructive). `icon` is an SF Symbol name; `iconOnly` buttons need `label`.
  // `pressed` makes it a toggle (Toggle(isOn:) { Label } .toggleStyle(.button)): the symbol fills, the label changes
  // and the button takes `color` (default the accent) as a soft tint. Never .borderedProminent for state.
  // Styles: borderedProminent is the one most likely action in a view (in-content, no glow); the glass styles are for the
  // navigation and toolbar layer only (HIG Materials: no Liquid Glass in the content layer).
  // Hit regions: a small button keeps its small look but its tappable area is at least 44 × 44 pt.
  import Icon from "./Icon.svelte";

  /**
   * @type {{
   *   variant?: 'bordered'|'borderedProminent'|'glass'|'glassProminent'|'plain',
   *   destructive?: boolean, icon?: string, iconOnly?: boolean, label?: string, size?: 'small'|'regular'|'large',
   *   full?: boolean, disabled?: boolean, pressed?: boolean, filledIcon?: boolean, busy?: boolean,
   *   onclick?: (e: MouseEvent) => void, children?: import('svelte').Snippet, id?: string, tone?: 'tint'|'label',
   *   oncontextmenu?: (e: MouseEvent) => void, title?: string, color?: string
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
    color,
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
  style:--toggle-tint={color}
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
    background: var(--tint);
    color: var(--on-tint);
    box-shadow: var(--glass-shadow), inset 0 1px 0 rgba(255, 255, 255, 0.35);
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
    background: color-mix(in srgb, var(--toggle-tint, var(--tint)) 16%, transparent);
    color: var(--toggle-tint, var(--tint));
  }
  /* Small controls: the look stays small, the hit region is 44 × 44 pt. */
  .small::after,
  .icon-only::after {
    content: "";
    position: absolute;
    left: 50%;
    top: 50%;
    width: max(100%, 44px);
    height: max(100%, 44px);
    transform: translate(-50%, -50%);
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
  :global([data-idiom="mac"]) .btn.bordered:not([aria-pressed="true"]) {
    background: var(--push);
    box-shadow: 0 0.5px 1px rgba(0, 0, 0, 0.18), inset 0 0 0 0.5px var(--push-edge);
  }
  :global([data-idiom="mac"]) .btn.bordered:not([aria-pressed="true"]):hover:not(:disabled) {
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
  :global([data-idiom="mac"]) .btn.bordered[aria-pressed="true"] {
    background: color-mix(in srgb, var(--toggle-tint, var(--tint)) 16%, transparent);
    color: var(--toggle-tint, var(--tint));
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
