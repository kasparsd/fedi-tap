<script>
  // The notice about the whole post or the composer: text under the section it explains, never a box ("Found on this
  // page.", "Bluesky posts are always public.", "Images won't go to blog.example."). Footnote style, secondaryLabel,
  // the standard footer insets. `error` turns it systemRed for a post that wasn't sent; nothing else is coloured (the composer's
  // "12 over the limit" is secondary with only the number red). Full sentences with a full stop. One of the four notice treatments (README, "Notices").
  // SwiftUI: Section { … } footer: { Text(…) } (the footer is already .font(.footnote) .foregroundStyle(.secondary)), or
  // the same Text under a standalone card in a ScrollView with .padding(.horizontal, 32).
  /** @type {{ lines?: string[], error?: boolean, children?: import('svelte').Snippet }} */
  let { lines = [], error = false, children } = $props();
</script>

{#if lines.length || children}
  <div class="footer" class:error role={error ? "alert" : undefined}>
    {#each lines as l}<p>{l}</p>{/each}
    {@render children?.()}
  </div>
{/if}

<style>
  .footer {
    margin-top: 0.5em;
    padding: 0 calc(var(--inset) + 0.9em);
    font-size: var(--t-footnote, 0.82em);
    line-height: 1.35;
    color: var(--label2);
    overflow-wrap: anywhere;
  }
  .footer p {
    margin: 0;
  }
  .footer p + p {
    margin-top: 0.35em;
  }
  .footer.error {
    color: var(--red);
  }
  :global([data-idiom="mac"]) .footer {
    padding: 0 calc(var(--inset) + 0.3em);
  }
</style>
