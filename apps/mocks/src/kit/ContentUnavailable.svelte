<script>
  // SwiftUI: ContentUnavailableView("Title", systemImage:, description:) { actions }
  import Icon from "./Icon.svelte";

  /** @type {{ title: string, icon: string, description?: string, children?: import('svelte').Snippet, tone?: 'neutral'|'warn' }} */
  let { title, icon, description = "", children, tone = "neutral" } = $props();
</script>

<div class="cu" role="group" aria-label={title}>
  <span class="ic" class:warn={tone === "warn"}><Icon name={icon} size="2.6em" /></span>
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
  .ic.warn {
    color: var(--orange);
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
