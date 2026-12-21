<script>
  // Who one handle of the post is for one account: a field to write it in, Find, and Keep as text. Where the
  // account's network can be searched as fast as one types, people matching what is typed are listed under it.
  import { openFinder, setSwap, suggestsPeople, suggestPeople } from "../state.svelte.js";

  let { account, swap } = $props();

  const id = $derived(`swap-${account.actor}-${swap.handle}`);
  const suggests = $derived(suggestsPeople(account));
  let people = $state.raw([]);
  let timer;
  let asked;

  function close() {
    clearTimeout(timer);
    asked?.abort();
    people = [];
  }

  function onInput(value) {
    setSwap(account.actor, swap.handle, value);
    if (!suggests) return;
    clearTimeout(timer);
    asked?.abort();
    const query = value.trim().replace(/^@/, "");
    // A link, a handle of the other network or one letter is nothing to search for.
    if (query.length < 2 || /[\s/@]/.test(query)) {
      people = [];
      return;
    }
    timer = setTimeout(async () => {
      asked = new AbortController();
      const { signal } = asked;
      // A search that fails says nothing: Find is there, and says why.
      const found = await suggestPeople(account.actor, query, signal).catch(() => []);
      if (!signal.aborted) people = found.slice(0, 5);
    }, 250);
  }

  function choose(handle) {
    close();
    setSwap(account.actor, swap.handle, handle);
    document.getElementById(id)?.focus();
  }

  // Leaving the field and its list closes the list.
  function onFocusOut(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) close();
  }

  $effect(() => close);
</script>

<div class="handle-swap" data-unresolved={swap.replacement ? undefined : ""}>
  <label for={id}>Mention {swap.handle} as</label>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="suggesting"
    onfocusout={onFocusOut}
    onkeydown={(event) => {
      if (event.key === "Escape" && people.length) {
        event.preventDefault();
        close();
      }
    }}
  >
    <div class="field">
      <input
        {id}
        type="text"
        autocomplete="off"
        autocapitalize="none"
        autocorrect="off"
        spellcheck="false"
        placeholder="{swap.example} or a link"
        value={swap.replacement}
        oninput={(event) => onInput(event.currentTarget.value)}
      >
      <button
        type="button"
        onclick={() => {
          close();
          openFinder(account.actor, swap.handle);
        }}
      >Find</button>
    </div>
    {#if people.length}
      <ul class="list suggestions" aria-label="People matching {swap.replacement}">
        {#each people as person (person.handle)}
          <li>
            <!-- Keeping the press from moving focus keeps the keyboard up, and the list in place for the tap. -->
            <button
              type="button"
              class="person"
              data-handle={person.handle}
              onmousedown={(event) => event.preventDefault()}
              onclick={() => choose(person.handle)}
            >
              <span class="who"><span>{person.name || person.handle}</span><span class="quiet">{person.handle}</span></span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
    {#if suggests}
      <p class="sr" role="status">{people.length ? `${people.length} suggestions.` : ""}</p>
    {/if}
  </div>
  <button type="button" onclick={() => { close(); setSwap(account.actor, swap.handle, swap.handle); }}>Keep as text</button>
</div>
