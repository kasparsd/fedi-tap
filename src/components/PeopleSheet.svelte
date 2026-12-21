<script>
  // Who is this handle on that account's network? A search of the network, and a tap on the person.
  import { app, choosePerson, closeFinder, finderClosed, findPeople } from "../state.svelte.js";
  import Sheet from "./Sheet.svelte";

  const finder = $derived(app.finder);
  let query = $state("");
  let seeded = null;
  // The search box starts with what the handle's name suggests (the search has already run for it).
  $effect(() => {
    const key = finder ? `${finder.actor} ${finder.handle}` : null;
    if (key !== seeded) {
      seeded = key;
      if (finder) query = finder.query;
    }
  });
</script>

<Sheet
  bind:open={app.finderOpen}
  docked
  id="people-sheet"
  aria-labelledby="people-title"
  onclose={finderClosed}
>
  {#if finder}
    <div class="row title">
      <h2 id="people-title">Find {finder.handle}</h2>
      <button type="button" id="people-close" aria-label="Close" onclick={closeFinder}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
    <form
      onsubmit={(event) => {
        event.preventDefault();
        void findPeople(query);
      }}
    >
      <label for="people-query">Search by name or handle</label>
      <div class="field">
        <input id="people-query" type="search" autocapitalize="none" spellcheck="false" bind:value={query}>
        <button type="submit" id="people-search">Search</button>
      </div>
    </form>
    <p id="people-status" class="quiet" role="status">
      {#if finder.status === "searching"}Searching…
      {:else if finder.status === "failed"}{finder.message}
      {:else if finder.status === "done" && !finder.people.length}Nobody found. Try another name, or type a handle, a link or plain text in its field instead.{/if}
    </p>
    {#if finder.people.length}
      <ul id="people-results" class="list">
        {#each finder.people as person (person.handle)}
          <li>
            <button type="button" class="person" data-handle={person.handle} onclick={() => choosePerson(person.handle)}>
              <span class="who"><span>{person.name || person.handle}</span><span class="quiet">{person.handle}</span></span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  {/if}
</Sheet>
