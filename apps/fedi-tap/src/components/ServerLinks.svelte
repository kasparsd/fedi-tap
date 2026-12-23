<script>
  // The same actions on an account's own server (Like, Repost, Reply, Follow, Open), as links that open it
  // in a new tab. The buttons above act as the account through its API; these act as whoever is signed in
  // on the server.
  import { serverActions } from "../lib/discovery.js";
  import ActionIcon from "./ActionIcon.svelte";

  let { account, object } = $props();

  const LABELS = { like: "Like", repost: "Repost", reply: "Reply", follow: "Follow", open: "Open" };
  const host = $derived(new URL(account.actor).hostname);
  const links = $derived(serverActions(account, object));
</script>

{#if links.length}
  <h3 class="group-label">Using {host} links</h3>
  <div class="actions" data-server-links>
    {#each links as { intent, href } (intent)}
      <a class="button" data-intent={intent} {href} target="_blank" rel="noopener noreferrer">
        <ActionIcon name={intent} />
        {LABELS[intent]}
      </a>
    {/each}
  </div>
{/if}
