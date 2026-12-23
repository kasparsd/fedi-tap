<script>
  // What a shared post offers once an account is connected, shown before that and not pressable.
  // A profile has only Follow, which sits in its card.
  import { actionLabel } from "../state.svelte.js";
  import ActionIcon from "./ActionIcon.svelte";

  let { object } = $props();
  const names = ["like", "repost", "reply"];
</script>

{#if !object.isActor}
  <fieldset id="preview-actions">
    <legend>Actions</legend>
    <div class="actions" data-count={names.length}>
      {#each names as name (name)}
        <button type="button" data-action={name} disabled><ActionIcon {name} />{actionLabel(name)}</button>
      {/each}
    </div>
  </fieldset>
{/if}
<p id="preview-note" class="quiet">Connect an account below to {object.isActor ? "follow" : "like, repost, reply or follow"}.</p>
