<script>
  // The posts of the loaded profile, or of a post's author, listed as text behind a disclosure, fetched
  // the first time it opens. Opening one loads it like a link, with its own actions; nothing in the list
  // is a link of its own.
  import { app, isBusy, moreOutbox, openListedPost, showOutbox } from "../state.svelte.js";
  import BusyLabel from "./BusyLabel.svelte";

  let open = $state(false);
  const shown = $derived(app.outbox?.owner === app.resolved?.outbox ? app.outbox : null);
  const who = $derived(app.resolved?.handle ?? "");

  // Closes again when the posts can't be had (another task is running, or the server refused).
  async function onToggle(event) {
    if (event.currentTarget.open && !shown && !(await showOutbox())) open = false;
  }
</script>

<details id="outbox" bind:open ontoggle={onToggle}>
  <summary>
    More from {who}
    {#if isBusy("outbox")}<span class="quiet">Loading…</span>{/if}
  </summary>
  {#if shown?.items.length}
    <ol id="outbox-list" class="posts" aria-label="Recent posts by {who}">
      {#each shown.items as item (item.id)}
        <li>
          <div class="row">
            <p class="quiet">{item.date}</p>
            <button
              type="button"
              data-action="open-post"
              aria-label="Open: {item.name || item.excerpt}"
              aria-disabled={app.busy ? "true" : undefined}
              onclick={() => openListedPost(item)}
            >Open</button>
          </div>
          {#if item.name}<strong>{item.name}</strong>{/if}
          <p>{item.excerpt}</p>
        </li>
      {/each}
    </ol>
  {:else if shown && !shown.next}
    <p class="quiet" id="outbox-empty">No posts to show.</p>
  {/if}
  <!-- Offered even over an empty list: a page can hold nothing listable (only reposts) with more after it. -->
  {#if shown?.next}
    <div class="actions">
      <button type="button" id="more-outbox" aria-disabled={app.busy ? "true" : undefined} onclick={moreOutbox}>
        <BusyLabel key="outbox" idle="Load more" busy="Loading…" />
      </button>
    </div>
  {/if}
</details>
