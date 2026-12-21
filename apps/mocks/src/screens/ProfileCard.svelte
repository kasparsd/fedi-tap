<script>
  // A profile link: header, then a few recent posts. Follow and Mention are in each account's card (a locked account’s Follow reads “Requested”).
  // SwiftUI: a header VStack + Section("Recent posts") of plain-text rows.
  import { addr } from "../model/fixtures.js";
  import { useWorld } from "../devices/context.js";
  import Avatar from "../kit/Avatar.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";

  /** @type {{ target: import('../model/fixtures.js').Target, cards?: import('svelte').Snippet, compact?: boolean }} */
  let { target, cards, compact = false } = $props();
  const w = useWorld();
  const a = $derived(/** @type {import('../model/fixtures.js').Author} */ (target.author));
</script>

<div class="profile">
<div class="prof">
  <Avatar name={a.name} hue={a.hue} size="4.4em" />
  <h2>{a.name}</h2>
  <span class="handle">{addr(a)}{a.locked ? " · Locked account" : ""}</span>
  <p class="bio">{a.bio}</p>
</div>
{@render cards?.()}
{#if !compact}
<Section header="Recent posts" footer={w.ui.share === "ext" ? "The card shows the latest few posts. Browse them in the app." : ""}>
  {#each target.recent ?? [] as p}
    <div class="post"><p>{p.text}</p><time>{p.time}</time></div>
  {/each}
  {#if w.ui.share === "ext"}
    <Row title="Open in FediTap" icon="arrow.up.forward.app" tint onclick={() => w.openInApp(target.id)} />
  {/if}
</Section>
{/if}
</div>

<style>
  .prof {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 0.35em;
    padding: 0.4em var(--inset) 0;
  }
  h2 {
    margin: 0.3em 0 0;
    font-size: 1.3em;
  }
  .handle {
    color: var(--label2);
    font-size: 0.85em;
    overflow-wrap: anywhere;
  }
  .bio {
    margin: 0.4em 0;
    max-width: 24em;
  }
  .profile {
    display: flex;
    flex-direction: column;
    gap: var(--section-gap);
  }
  .post {
    padding: 0.7em 1em;
    border-top: 0.5px solid var(--sep);
  }
  .post:first-child {
    border-top: 0;
  }
  .post p {
    margin: 0;
  }
  time {
    font-size: 0.8em;
    color: var(--label2);
  }
</style>
