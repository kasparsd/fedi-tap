<script>
  // SwiftUI: Section(header:footer:) inside List { } with .listStyle(.insetGrouped).
  /** @type {{ header?: string, footer?: string, children?: import('svelte').Snippet, footerContent?: import('svelte').Snippet, label?: string }} */
  let { header = "", footer = "", children, footerContent, label = "" } = $props();
</script>

<section class="section" aria-label={label || header || undefined}>
  {#if header}<h2 class="header">{header}</h2>{/if}
  <div class="group">{@render children?.()}</div>
  {#if footer}<p class="footer">{footer}</p>{/if}
  {#if footerContent}<div class="footer">{@render footerContent()}</div>{/if}
</section>

<style>
  .section {
    margin: 0 0 1.6em;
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
  :global([data-idiom="mac"]) .footer {
    padding: 0 calc(var(--inset) + 0.3em);
  }
  :global([data-idiom="mac"]) .group {
    box-shadow: 0 0 0 0.5px var(--sep);
  }
  .footer {
    margin: 0.5em 0 0;
    padding: 0 calc(var(--inset) + 0.9em);
    font-size: 0.82em;
    color: var(--label2);
  }
</style>
