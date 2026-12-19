<script>
  // The posts of the loaded profile, or of a post's author, listed as text. Opening one loads it like a
  // link, with its own actions; nothing in the list is a link of its own.
  import { app, moreOutbox, openListedPost, toggleOutbox } from "../state.svelte.js";
  import BusyLabel from "./BusyLabel.svelte";

  const shown = $derived(app.outbox?.owner === app.resolved?.outbox ? app.outbox : null);
  const open = $derived(Boolean(shown?.open));
  const who = $derived(app.resolved?.handle ?? "");
</script>

<section id="outbox">
  <div class="actions">
    <button
      type="button"
      id="show-outbox"
      aria-expanded={open}
      aria-controls={open ? "outbox-list" : undefined}
      aria-disabled={app.busy ? "true" : undefined}
      onclick={toggleOutbox}
    >
      <BusyLabel key="outbox" idle={open ? "Hide posts" : "Recent posts"} busy="Loading…" reserve={["Recent posts", "Hide posts"]} />
    </button>
  </div>
  {#if open && shown.items.length}
    <ol id="outbox-list" class="posts" aria-label="Recent posts by {who}">
      {#each shown.items as item (item.id)}
        <li>
          {#if item.name}<strong>{item.name}</strong>{/if}
          <p>{item.excerpt}</p>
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
        </li>
      {/each}
    </ol>
    {#if shown.next}
      <div class="actions">
        <button type="button" id="more-outbox" aria-disabled={app.busy ? "true" : undefined} onclick={moreOutbox}>
          <BusyLabel key="outbox" idle="Load more" busy="Loading…" />
        </button>
      </div>
    {/if}
  {/if}
</section>
