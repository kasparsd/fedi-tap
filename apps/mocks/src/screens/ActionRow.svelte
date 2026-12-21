<script>
  // Like, Repost, Bookmark (Mastodon-API accounts only), Reply. One tap acts as the current account; a long
  // press (right-click on the Mac) lists every connected account and its state for this post.
  // SwiftUI: LazyVGrid of Button(.bordered) with .contextMenu { ForEach(accounts) { Button("Like as …") } }.
  import { useWorld } from "../devices/context.js";
  import Button from "../kit/Button.svelte";
  import ContextMenu from "../kit/ContextMenu.svelte";

  /** @type {{ targetId: string, onreply: () => void }} */
  let { targetId, onreply } = $props();
  const w = useWorld();
  const r = $derived(w.reaction(targetId));
  const canBookmark = $derived(w.active?.api === "mastodon");
  const verbs = {
    like: ["Like", "Liked"],
    repost: ["Repost", "Reposted"],
    bookmark: ["Bookmark", "Bookmarked"],
  };

  /** @param {'like'|'repost'|'bookmark'|'reply'} kind */
  function items(kind) {
    if (w.here.length < 2) return [];
    const out = /** @type {import('../kit/MenuPanel.svelte').MenuItem[]} */ ([{ header: kind === "reply" ? "Reply as" : "Act as" }]);
    for (const a of w.here) {
      const who = `@${a.handle}@${a.server}`;
      if (kind === "reply") {
        out.push({ label: who, checked: a.id === w.active?.id, onselect: () => { w.switchAccount(a.id); onreply(); } });
        continue;
      }
      const rx = w.reaction(targetId, a.id);
      const on = kind === "like" ? rx.liked : kind === "repost" ? rx.reposted : rx.bookmarked;
      const noBookmark = kind === "bookmark" && a.api !== "mastodon";
      const [v, done] = verbs[kind];
      out.push({
        label: noBookmark ? `${v} isn’t available on ${a.server}` : on ? `${done} as ${who}` : `${v} as ${who}`,
        checked: on,
        disabled: noBookmark,
        onselect: () => (on ? w.toggleOff(kind, targetId) : w.act(kind, targetId, a.id)),
      });
    }
    return out;
  }

  /** @param {'like'|'repost'|'bookmark'} kind @param {boolean} on */
  function tap(kind, on) {
    if (on) w.toggleOff(kind, targetId);
    else w.act(kind, targetId);
  }
</script>

{#if w.readyAction && w.readyAction.targetId === targetId}
  <p class="ready" role="status">Ready: {verbs[w.readyAction.kind]?.[0] ?? "Follow"} as {w.full(w.account(w.readyAction.accountId) ?? null)}. Nothing is sent until you tap it.</p>
{/if}
<div class="row" role="group" aria-label="Actions" class:odd={!canBookmark}>
  <ContextMenu items={items("like")} open={w.ui.actionMenu === "like"} label="Like as">
    <Button full variant={w.readyAction?.kind === "like" ? "borderedProminent" : "bordered"} icon="heart" filledIcon={r.liked} pressed={r.liked} busy={w.ui.busy === "like"} onclick={() => tap("like", r.liked)}>{r.liked ? "Liked" : "Like"}</Button>
  </ContextMenu>
  <ContextMenu items={items("repost")} open={w.ui.actionMenu === "repost"} label="Repost as" align="end">
    <Button full variant={w.readyAction?.kind === "repost" ? "borderedProminent" : "bordered"} icon="repeat" pressed={r.reposted} busy={w.ui.busy === "repost"} onclick={() => tap("repost", r.reposted)}>{r.reposted ? "Reposted" : "Repost"}</Button>
  </ContextMenu>
  {#if canBookmark}
    <ContextMenu items={items("bookmark")} open={w.ui.actionMenu === "bookmark"} label="Bookmark as" up>
      <Button full variant="bordered" icon="bookmark" filledIcon={r.bookmarked} pressed={r.bookmarked} busy={w.ui.busy === "bookmark"} onclick={() => tap("bookmark", r.bookmarked)}>{r.bookmarked ? "Bookmarked" : "Bookmark"}</Button>
    </ContextMenu>
  {/if}
  <ContextMenu items={items("reply")} open={w.ui.actionMenu === "reply"} label="Reply as" up align="end">
    <Button full variant="bordered" icon="reply" onclick={onreply}>Reply</Button>
  </ContextMenu>
</div>

<style>
  .ready {
    margin: 0 var(--inset) 0.7em;
    font-size: 0.88em;
    color: var(--tint);
    font-weight: 600;
  }
  .row {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(8.2em, 1fr));
    gap: 0.6em;
    margin: 0 var(--inset);
  }
  :global([data-idiom="mac"]) .row {
    grid-template-columns: repeat(auto-fit, minmax(6.4em, 1fr));
  }
</style>
