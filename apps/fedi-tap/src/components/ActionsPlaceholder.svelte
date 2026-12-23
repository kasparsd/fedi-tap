<script>
  // The actions, held in place (inert, greyed) while the first link loads, so the page does not jump when
  // the post arrives: one group for each account that can open it. Which buttons there are is already
  // known: Like, Repost and Reply act through the API, and an account's server advertised its own set when
  // it was connected.
  import { can } from "../lib/backend.js";
  import { advertisedActions } from "../lib/discovery.js";
  import { actionLabel, app } from "../state.svelte.js";
  import ActionIcon from "./ActionIcon.svelte";

  const label = (name) => (name === "open" ? "Open" : actionLabel(name));
  const ownOf = (account) =>
    can(account, "bookmark") ? ["like", "repost", "reply", "bookmark"] : ["like", "repost", "reply"];
</script>

<div id="post-loading" class="placeholder" inert aria-hidden="true">
  {#each app.usable as account (account.actor)}
    {@const server = advertisedActions(account)}
    {@const own = ownOf(account)}
    {#if server.length}<h3 class="group-label">Using API</h3>{/if}
    <div class="actions" data-count={own.length}>
      {#each own as name (name)}
        <button type="button" aria-disabled="true" tabindex="-1"><ActionIcon {name} />{label(name)}</button>
      {/each}
    </div>
    {#if server.length}
      <h3 class="group-label">Using {new URL(account.actor).hostname} links</h3>
      <div class="actions">
        {#each server as name (name)}
          <button type="button" aria-disabled="true" tabindex="-1"><ActionIcon {name} />{label(name)}</button>
        {/each}
      </div>
    {/if}
  {/each}
</div>
