<script>
  // SwiftUI: a List row — LabeledContent, Label, NavigationLink (chevron), Button (onclick) or
  // Toggle's container. `iconTint` draws the rounded square icon used in Settings.
  import Icon from "./Icon.svelte";

  /**
   * @type {{
   *   title?: string, subtitle?: string, value?: string, icon?: string, iconTint?: string, chevron?: boolean,
   *   onclick?: () => void, destructive?: boolean, selected?: boolean, disabled?: boolean, tint?: boolean,
   *   leading?: import('svelte').Snippet, trailing?: import('svelte').Snippet, children?: import('svelte').Snippet,
   *   label?: string
   * }}
   */
  let { title = "", subtitle = "", value = "", icon = "", iconTint = "", chevron = false, onclick, destructive = false, selected = false, disabled = false, tint = false, leading, trailing, children, label = "" } = $props();
</script>

{#snippet inner()}
  {#if leading}{@render leading()}{:else if icon}
    <span class="ic" style:background={iconTint || "transparent"} class:plain={!iconTint}><Icon name={icon} size={iconTint ? "0.95em" : "1.2em"} /></span>
  {/if}
  <span class="body">
    {#if title}<span class="title">{title}</span>{/if}
    {#if subtitle}<span class="subtitle">{subtitle}</span>{/if}
    {@render children?.()}
  </span>
  {#if value}<span class="value">{value}</span>{/if}
  {@render trailing?.()}
  {#if selected}<span class="check"><Icon name="checkmark" /></span>{/if}
  {#if chevron}<span class="chev"><Icon name="chevron.right" size="0.9em" /></span>{/if}
{/snippet}

{#if onclick}
  <button class="row action" class:destructive class:tint type="button" {disabled} aria-label={label || undefined} {onclick}>{@render inner()}</button>
{:else}
  <div class="row" class:destructive class:tint>{@render inner()}</div>
{/if}

<style>
  .row {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.75em;
    width: 100%;
    min-height: var(--row-h);
    padding: 0.55em 1em;
    box-sizing: border-box;
    border: 0;
    background: transparent;
    text-align: left;
    font: inherit;
    color: var(--label);
  }
  .action:active:not(:disabled) {
    background: var(--fill);
  }
  .action:hover:not(:disabled) {
    background: var(--hover);
  }
  .action:disabled {
    opacity: 0.4;
  }
  .destructive {
    color: var(--red);
  }
  .tint {
    color: var(--tint);
  }
  .body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.1em;
  }
  .title {
    overflow-wrap: break-word;
  }
  .subtitle {
    font-size: 0.82em;
    color: var(--label2);
    overflow-wrap: anywhere;
  }
  .value {
    color: var(--label2);
    text-align: right;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  :global([data-idiom="mac"]) .row {
    padding: 0.35em 1em;
  }
  .chev,
  .check {
    color: var(--label3);
    display: inline-flex;
  }
  .check {
    color: var(--tint);
  }
  .ic {
    display: inline-grid;
    place-items: center;
    width: 1.75em;
    height: 1.75em;
    border-radius: 0.4em;
    color: var(--on-tint);
    flex: none;
  }
  .ic.plain {
    color: var(--tint);
    width: 1.5em;
  }
</style>
