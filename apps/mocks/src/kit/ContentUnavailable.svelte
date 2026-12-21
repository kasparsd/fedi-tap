<script>
  // Nothing to show at all (offline, not a link, nothing found, unsupported server): a symbol, a title, one sentence and one
  // action. The fourth notice treatment (README, "Notices"); never used for something that has content next to it.
  // SwiftUI: ContentUnavailableView("Title", systemImage:, description:) { actions }
  import Icon from "./Icon.svelte";

  /** @type {{ title: string, icon: string, description?: string, children?: import('svelte').Snippet }} */
  let { title, icon, description = "", children } = $props();
</script>

<div class="cu" role="group" aria-label={title}>
  <span class="ic"><Icon name={icon} size="2.6em" /></span>
  <h2>{title}</h2>
  {#if description}<p>{description}</p>{/if}
  {#if children}<div class="acts">{@render children()}</div>{/if}
</div>

<style>
  .cu {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 0.5em;
    padding: 1.6em var(--inset);
  }
  .ic {
    color: var(--label2);
  }
  h2 {
    margin: 0;
    font-size: 1.25em;
    font-weight: 700;
  }
  p {
    margin: 0;
    max-width: 20em;
    color: var(--label2);
    font-size: 0.95em;
  }
  .acts {
    margin-top: 0.7em;
    display: flex;
    flex-direction: column;
    gap: 0.5em;
    align-items: center;
  }
</style>
