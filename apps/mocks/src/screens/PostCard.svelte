<script>
  // The post being reacted to: author, text, image thumbnails, time and server. Shown first, then the actions.
  // SwiftUI: a VStack in a grouped Section/GroupBox; remote text is plain Text (never rendered as HTML).
  import { useWorld } from "../devices/context.js";
  import Avatar from "../kit/Avatar.svelte";
  import Button from "../kit/Button.svelte";
  import Thumb from "../kit/Thumb.svelte";

  /** @type {{ target: import('../model/fixtures.js').Target, compact?: boolean }} */
  let { target, compact = false } = $props();
  const w = useWorld();
  const a = $derived(/** @type {import('../model/fixtures.js').Author} */ (target.author));
  const r = $derived(w.reaction(target.id));
  const followLabel = $derived(r.follow === "yes" ? "Following" : r.follow === "requested" ? "Follow requested" : "Follow");
</script>

<article class="card" aria-label="Post by {a.name}">
  <header>
    <button class="author" disabled={w.ui.share !== "ext"} aria-label="{a.name}, open in FediTap" onclick={() => (w.ui.openInApp = { targetId: target.id, what: "author" })}>
      <Avatar name={a.name} hue={a.hue} size="2.8em" />
      <span class="who">
        <strong>{a.name}</strong>
        <span class="handle">@{a.handle}@{a.server}</span>
      </span>
    </button>
    <time>{target.time}</time>
  </header>
  <p class="text">{target.text}</p>
  {#if target.images?.length}
    <div class="imgs n{target.images.length}">
      {#each target.images as img}
        <Thumb hue={img.hue} scene={img.scene} label={img.alt} radius="0.6em" ratio={target.images.length === 1 ? "16 / 10" : "1 / 1"} />
      {/each}
    </div>
  {/if}
  <footer>
    <span class="meta">{a.server} · Public{#if w.sourceLine(target.id)}<br /><span class="src">{w.sourceLine(target.id)}</span>{/if}</span>
    {#if !compact}
      <Button
        size="small"
        variant="bordered"
        icon={r.follow === "yes" ? "person.checkmark" : "person.badge.plus"}
        pressed={r.follow !== "no" ? true : undefined}
        busy={w.ui.busy === "follow"}
        onclick={() => (r.follow === "no" ? w.act("follow", target.id) : w.toggleOff("follow", target.id))}
      >{followLabel}</Button>
    {/if}
  </footer>
</article>

<style>
  .card {
    margin: 0 var(--inset);
    padding: 1em;
    border-radius: var(--radius-card);
    background: var(--cell);
    display: flex;
    flex-direction: column;
    gap: 0.7em;
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.7em;
  }
  .author {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 0.7em;
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: inherit;
    text-align: left;
  }
  .src {
    color: var(--label2);
  }
  .who {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .handle {
    font-size: 0.82em;
    color: var(--label2);
    overflow-wrap: anywhere;
  }
  time {
    font-size: 0.82em;
    color: var(--label2);
    align-self: flex-start;
  }
  .text {
    margin: 0;
    line-height: 1.38;
    overflow-wrap: anywhere;
  }
  .imgs {
    display: grid;
    gap: 0.3em;
    border-radius: 0.7em;
    overflow: hidden;
  }
  .n2 {
    grid-template-columns: 1fr 1fr;
  }
  .n3 {
    grid-template-columns: 1fr 1fr 1fr;
  }
  .n4 {
    grid-template-columns: 1fr 1fr;
  }
  footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6em;
    flex-wrap: wrap;
  }
  .meta {
    font-size: 0.82em;
    color: var(--label2);
  }
</style>
