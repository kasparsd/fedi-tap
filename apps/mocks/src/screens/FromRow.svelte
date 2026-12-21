<script>
  // The composer's From row: the selected accounts as avatar chips (like Mail's From), opening a multi-select
  // list of the connected accounts. Starts with the current account only and is not remembered between posts.
  // SwiftUI: a Row with a Button; the list is `List(accounts, selection: $selected)` with EditMode multi-select
  // (checkmarks), shown inline here and as a popover on iPad and Mac.
  import { useWorld } from "../devices/context.js";
  import Avatar from "../kit/Avatar.svelte";
  import Icon from "../kit/Icon.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";

  /** @type {{ draft: ReturnType<typeof import('../model/world.svelte.js').emptyDraft> }} */
  let { draft } = $props();
  const w = useWorld();
  const chosen = $derived(w.fromAccounts(draft));
  const gaps = $derived(w.gaps(draft));
  const open = $derived(w.ui.fromOpen);
</script>

<Section>
  <button class="from" aria-expanded={open} onclick={() => (w.ui.fromOpen = !open)}>
    <span class="lbl">From</span>
    <span class="chips">
      {#each chosen as a}
        <span class="chip"><Avatar name={a.name} hue={a.hue} size="1.7em" /><span class="h">@{a.handle}{chosen.length > 1 || w.here.length > 1 ? `@${a.server}` : ""}</span></span>
      {/each}
    </span>
    <span class="chev" class:open><Icon name="chevron.down" size="0.9em" /></span>
  </button>
  {#if open}
    <div role="group" aria-label="Choose accounts to post from">
      {#each w.here as a}
        <Row
          title={a.name}
          subtitle="@{a.handle}@{a.server}{!a.images ? ' · No images' : ''}"
          selected={chosen.some((c) => c.id === a.id)}
          onclick={() => w.toggleFrom(draft, a.id)}
        >
          {#snippet leading()}<Avatar name={a.name} hue={a.hue} size="2.2em" />{/snippet}
        </Row>
      {/each}
    </div>
  {/if}
</Section>
{#if gaps.length}
  <div class="gaps" role="status">
    {#each gaps as g}
      <div class="gap">
        <Icon name="info.circle" size="1em" />
        <span>{g.text}</span>
        <button class="rm" onclick={() => w.toggleFrom(draft, g.accountId)}>Remove {w.account(g.accountId)?.server}</button>
      </div>
    {/each}
  </div>
{/if}

<style>
  .from {
    display: flex;
    align-items: center;
    gap: 0.8em;
    width: 100%;
    min-height: var(--row-h);
    box-sizing: border-box;
    padding: 0.5em 1em;
    border: 0;
    background: transparent;
    font: inherit;
    text-align: left;
    color: var(--label);
  }
  .lbl {
    color: var(--label2);
  }
  .chips {
    flex: 1;
    display: flex;
    flex-wrap: wrap;
    gap: 0.4em;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.4em;
    padding: 0.15em 0.7em 0.15em 0.15em;
    border-radius: 2em;
    background: var(--fill2);
    font-size: 0.9em;
    min-width: 0;
  }
  .h {
    overflow-wrap: anywhere;
  }
  .chev {
    color: var(--label3);
    display: inline-flex;
    transition: transform 0.2s;
  }
  .chev.open {
    transform: rotate(180deg);
  }
  .gaps {
    margin: -0.9em var(--inset) 1.2em;
    display: flex;
    flex-direction: column;
    gap: 0.4em;
  }
  .gap {
    display: flex;
    align-items: center;
    gap: 0.5em;
    flex-wrap: wrap;
    font-size: 0.85em;
    color: var(--label2);
    padding: 0 0.9em;
  }
  .gap :global(svg) {
    color: var(--orange);
  }
  .rm {
    border: 0;
    background: none;
    padding: 0;
    color: var(--tint);
    font: inherit;
    font-weight: 600;
  }
</style>
