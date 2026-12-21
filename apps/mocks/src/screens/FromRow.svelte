<script>
  // The composer's From row, like Mail's: label left, value right ("@mira@social.example" or "3 Accounts"), one tap to change.
  // It pushes "Post From", a multi-select list of the connected accounts (FromPage). Shown only for a new post with
  // two or more accounts; starts with the current account only and is not remembered between posts.
  // SwiftUI: LabeledContent("From") { Text(summary) } inside a NavigationLink → List(accounts, selection:) with checkmarks.
  import { useWorld } from "../devices/context.js";
  import Icon from "../kit/Icon.svelte";
  import Section from "../kit/Section.svelte";

  /** @type {{ draft: ReturnType<typeof import('../model/world.svelte.js').emptyDraft> }} */
  let { draft } = $props();
  const w = useWorld();
  const chosen = $derived(w.fromAccounts(draft));
  const summary = $derived(chosen.length === 1 ? w.full(chosen[0]) : `${chosen.length} Accounts`);
</script>

<Section>
  <button class="from" onclick={() => (w.ui.fromOpen = true)}>
    <span class="lbl">From</span>
    <span class="val">{summary}</span>
    <span class="chev"><Icon name="chevron.right" size="0.9em" /></span>
  </button>
</Section>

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
  .val {
    flex: 1;
    text-align: right;
    color: var(--label2);
    overflow-wrap: anywhere;
  }
  .chev {
    color: var(--label3);
    display: inline-flex;
  }
</style>
