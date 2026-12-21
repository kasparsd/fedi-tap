<script>
  // A link preview for a page that isn't a post itself, or that names its posts on other networks (title, site, summary).
  // SwiftUI: LPLinkView (LinkPresentation) or a GroupBox with the same fields.
  import Icon from "../kit/Icon.svelte";

  /** @type {{ target: import('../model/fixtures.js').Target }} */
  let { target } = $props();
</script>

<div class="link">
  <span class="ic"><Icon name="link" /></span>
  <div class="t">
    <strong>{target.title}</strong>
    <span class="site">{target.site}{target.byline ? ` · ${target.byline}` : ""}</span>
    {#if target.summary}<span class="sum">{target.summary}</span>{/if}
  </div>
</div>

<style>
  .link {
    display: flex;
    gap: 0.8em;
    padding: 0.8em 1em;
    align-items: flex-start;
  }
  .ic {
    width: 2.4em;
    height: 2.4em;
    border-radius: 0.6em;
    background: var(--fill);
    display: grid;
    place-items: center;
    flex: none;
    color: var(--label2);
  }
  .t {
    display: flex;
    flex-direction: column;
    gap: 0.15em;
    min-width: 0;
  }
  .site {
    font-size: 0.82em;
    color: var(--label2);
  }
  .sum {
    font-size: 0.88em;
    color: var(--label2);
  }
</style>
