<script>
  // Like, Repost, Bookmark (Mastodon-API accounts only), Reply. Each is a toggle: the symbol fills, the label changes
  // and it takes its colour (heart pink, repost green, bookmark orange) only while on; pressing again undoes it. One
  // tap acts as the current account; a long press (right-click on the Mac) lists the connected accounts that can do
  // it, each as a checkmark item ("Like as @mira@…"). Unavailable accounts are left out of the menu, not dimmed.
  // SwiftUI: Toggle(isOn:) { Label("Like", systemImage: "heart") }.toggleStyle(.button) inside a Grid, each wrapped in
  // Menu { ForEach(accounts) { Toggle("Like as \(handle)", isOn: …) } } label: { … } primaryAction: { like() };
  // `.sensoryFeedback(.success, trigger:)`; `.accessibilityAction(named: "Like as …")` for VoiceOver users.
  import { useWorld } from "../devices/context.js";
  import Button from "../kit/Button.svelte";
  import ContextMenu from "../kit/ContextMenu.svelte";

  /** @type {{ targetId: string, onreply: () => void, disabled?: boolean }} */
  let { targetId, onreply, disabled = false } = $props();
  const w = useWorld();
  const r = $derived(w.reaction(targetId));
  const canBookmark = $derived(w.active?.api === "mastodon");
  const ready = $derived(w.readyAction && w.readyAction.targetId === targetId ? w.readyAction.kind : "");
  const verbs = {
    like: ["Like", "Liked", "heart", "var(--pink)"],
    repost: ["Repost", "Reposted", "arrow.2.squarepath", "var(--green)"],
    bookmark: ["Bookmark", "Bookmarked", "bookmark", "var(--orange)"],
  };

  /** @param {'like'|'repost'|'bookmark'|'reply'} kind */
  function items(kind) {
    if (w.here.length < 2 || disabled) return [];
    const out = /** @type {import('../kit/MenuPanel.svelte').MenuItem[]} */ ([]);
    for (const a of w.here) {
      const who = `@${a.handle}@${a.server}`;
      if (kind === "reply") {
        out.push({ label: `Reply as ${who}`, checked: a.id === w.active?.id, onselect: () => { w.switchAccount(a.id); onreply(); } });
        continue;
      }
      if (kind === "bookmark" && a.api !== "mastodon") continue;
      out.push({ label: `${verbs[kind][0]} as ${who}`, checked: w.isOn(kind, targetId, a.id), onselect: () => w.act(kind, targetId, a.id) });
    }
    return out;
  }
</script>

{#snippet toggle(/** @type {'like'|'repost'|'bookmark'} */ kind)}
  {@const on = w.isOn(kind, targetId)}
  <div class="slot" class:ready={ready === kind}>
    <ContextMenu items={items(kind)} open={w.ui.actionMenu === kind} label="{verbs[kind][0]} as" up={kind === "bookmark"} align={kind === "repost" ? "end" : "start"}>
      <Button full {disabled} icon={verbs[kind][2]} filledIcon={on} pressed={on} color={verbs[kind][3]} busy={w.ui.busy === kind} onclick={() => w.act(kind, targetId)}>{on ? verbs[kind][1] : verbs[kind][0]}</Button>
    </ContextMenu>
  </div>
{/snippet}

{#if ready}
  <p class="readynote" role="status">Ready to {verbs[/** @type {'like'|'repost'|'bookmark'} */ (ready)]?.[0].toLowerCase() ?? "follow"} as {w.full(w.account(w.readyAction?.accountId ?? "") ?? null)}. Nothing is sent until you press it.</p>
{/if}
<div class="row" role="group" aria-label="Actions">
  <div class="grid" class:three={!canBookmark}>
    {@render toggle("like")}
    {@render toggle("repost")}
    {#if canBookmark}{@render toggle("bookmark")}{/if}
    <div class="slot">
      <ContextMenu items={items("reply")} open={w.ui.actionMenu === "reply"} label="Reply as" up align="end">
        <Button full {disabled} icon="arrowshape.turn.up.left" onclick={onreply}>Reply</Button>
      </ContextMenu>
    </div>
  </div>
</div>

<style>
  .readynote {
    margin: 0 var(--inset) 0.7em;
    font-size: var(--t-footnote, 0.82em);
    color: var(--label2);
  }
  .row {
    margin: 0 var(--inset);
    container-type: inline-size;
  }
  /* Two by two on a phone, one row where there is width (iPad, Mac), one column at accessibility text sizes: the
     query is in em, so a bigger Dynamic Type size crosses the threshold. */
  .grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.6em;
  }
  .grid.three > :global(:last-child) {
    grid-column: 1 / -1;
  }
  @container (min-width: 32em) {
    .grid.three > :global(:last-child) {
      grid-column: auto;
    }
    .grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    .grid.three {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  @container (max-width: 15.5em) {
    .grid,
    .grid.three {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .slot.ready :global(.btn) {
    box-shadow: 0 0 0 0.14em var(--tint);
  }
  :global([data-idiom="mac"]) .grid {
    gap: 0.5em;
  }
</style>
