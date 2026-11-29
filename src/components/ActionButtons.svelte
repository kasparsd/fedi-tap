<script>
  // Like, Repost, Reply and (where the API has it) Bookmark act on the post. Follow acts on its author, so it sits in the byline
  // (TargetCard). A profile has only Follow, so this row is left out for it.
  import { can } from "../lib/backend.js";
  import { serverActions } from "../lib/discovery.js";
  import { app } from "../state.svelte.js";
  import ActionButton from "./ActionButton.svelte";

  // Two groups when the person's server also offers the actions: name each, so it is clear which acts how.
  const replyUnknown = $derived(!app.resolved.isActor && !app.resolved.visibility);
  const bookmarkable = $derived(can(app.current, "bookmark"));
  const grouped = $derived(serverActions(app.current, app.resolved).length > 0);
</script>

{#if grouped}<h3 id="api-label" class="group-label">Using API</h3>{/if}
<fieldset id="action-controls">
  <legend>Actions</legend>
  <div class="actions" data-count={bookmarkable ? 4 : 3}>
    <ActionButton name="like" />
    <ActionButton name="repost" />
    <ActionButton name="reply" />
    {#if bookmarkable}<ActionButton name="bookmark" />{/if}
  </div>
  {#if replyUnknown}
    <p id="reply-unavailable" class="quiet">
      This post doesn’t say who can see it, so FediTap can’t reply to it safely.
    </p>
  {/if}
</fieldset>
