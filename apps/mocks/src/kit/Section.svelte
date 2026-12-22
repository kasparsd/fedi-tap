<script>
  // SwiftUI: Section(header:footer:) inside List { } with .listStyle(.insetGrouped).
  // The footer is the SectionFooter notice (about the whole section / composer); `error` adds a first red line.
  import SectionFooter from "./SectionFooter.svelte";
  /** @type {{ header?: string, footer?: string|string[], error?: string, flush?: boolean, children?: import('svelte').Snippet, footerContent?: import('svelte').Snippet, label?: string }} */
  let { header = "", footer = "", error = "", flush = false, children, footerContent, label = "" } = $props();
  const lines = $derived((Array.isArray(footer) ? footer : [footer]).filter(Boolean));
</script>

<section class="section" class:flush aria-label={label || header || undefined}>
  {#if header}<h2 class="header">{header}</h2>{/if}
  <div class="group">{@render children?.()}</div>
  {#if error}<SectionFooter error lines={[error]} />{/if}
  <SectionFooter {lines} />
  {#if footerContent}<SectionFooter>{@render footerContent()}</SectionFooter>{/if}
</section>

<style>
  .section {
    margin: 0 0 var(--section-gap);
  }
  .section.flush {
    margin-bottom: 0;
  }
  .header {
    margin: 0 0 0.45em;
    padding: 0 calc(var(--inset) + 0.9em);
    font-size: 0.82em;
    font-weight: 400; /* iOS 26 grouped headers are sentence/Title Case, not all caps (verify on device) */
    color: var(--label2);
  }
  .group {
    margin: 0 var(--inset);
    background: var(--cell);
    border-radius: var(--radius-card);
  }
  .group > :global(.row + .row)::before {
    content: "";
    position: absolute;
    top: 0;
    left: 1em;
    right: 0;
    border-top: 0.5px solid var(--sep);
  }
  .group > :global(.row:first-child) {
    border-top-left-radius: var(--radius-card);
    border-top-right-radius: var(--radius-card);
  }
  .group > :global(.row:last-child) {
    border-bottom-left-radius: var(--radius-card);
    border-bottom-right-radius: var(--radius-card);
  }
  :global([data-idiom="mac"]) .header {
    text-transform: none;
    font-weight: 600;
    font-size: 0.92em;
    padding: 0 calc(var(--inset) + 0.3em);
  }
  :global([data-idiom="mac"]) .group {
    box-shadow: 0 0 0 0.5px var(--sep);
  }
</style>
