<script>
  // A profile link: header with Follow, then a few recent posts. Follow requested for locked accounts.
  // SwiftUI: a header VStack + Section("Recent posts") of plain-text rows.
  import { useWorld } from "../devices/context.js";
  import Avatar from "../kit/Avatar.svelte";
  import Button from "../kit/Button.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";

  /** @type {{ target: import('../model/fixtures.js').Target, onmention: () => void }} */
  let { target, onmention } = $props();
  const w = useWorld();
  const a = $derived(/** @type {import('../model/fixtures.js').Author} */ (target.author));
  const r = $derived(w.reaction(target.id));
  const label = $derived(r.follow === "yes" ? "Following" : r.follow === "requested" ? "Follow requested" : "Follow");
</script>

<div class="prof">
  <Avatar name={a.name} hue={a.hue} size="4.4em" />
  <h2>{a.name}</h2>
  <span class="handle">@{a.handle}@{a.server}{a.locked ? " · Locked account" : ""}</span>
  <p class="bio">{a.bio}</p>
  <div class="acts">
    <Button
      variant={r.follow === "no" ? "borderedProminent" : "bordered"}
      icon={r.follow === "yes" ? "person.checkmark" : "person.badge.plus"}
      busy={w.ui.busy === "follow"}
      pressed={r.follow !== "no" ? true : undefined}
      onclick={() => (r.follow === "no" ? w.act("follow", target.id) : w.toggleOff("follow", target.id))}
    >{label}</Button>
    <Button variant="bordered" icon="at" onclick={onmention}>Mention</Button>
  </div>
</div>
<Section header="Recent posts">
  {#each target.recent ?? [] as p}
    <div class="post"><p>{p.text}</p><time>{p.time}</time></div>
  {/each}
  {#if w.ui.share === "ext"}
    <Row title="More posts" subtitle="The card shows the latest few. Browse in the app." icon="arrow.up.forward.app" tint onclick={() => (w.ui.openInApp = { targetId: target.id, what: "more posts" })} />
  {/if}
</Section>

<style>
  .prof {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 0.35em;
    padding: 0.4em var(--inset) 1.4em;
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
  .acts {
    display: flex;
    gap: 0.6em;
    flex-wrap: wrap;
    justify-content: center;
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
