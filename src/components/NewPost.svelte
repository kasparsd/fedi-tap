<script>
  // Starts a new post, from the link field when it holds a link: an opened post or profile mentions its
  // author, and a post adds its link. The composer is the same sheet a reply uses.
  import { app, openCompose } from "../state.svelte.js";
</script>

<button
  type="button"
  id="compose-open"
  aria-haspopup="dialog"
  aria-disabled={app.busy ? "true" : undefined}
  onclick={() => openCompose("post")}
>
  New post
</button>
