<script>
  // Who one handle of the post is for one account: a field to write it in, Find, and Keep as text. Where the
  // account's network can be searched as fast as one types, matching people are the field's suggestions, shown
  // by the browser as the server field's are.
  import { openFinder, setSwap, suggestsPeople, suggestPeople } from "../state.svelte.js";

  let { account, swap } = $props();

  const id = $derived(`swap-${account.actor}-${swap.handle}`);
  const suggests = $derived(suggestsPeople(account));
  let people = $state.raw([]);
  let timer;
  let asked;

  function stop() {
    clearTimeout(timer);
    asked?.abort();
  }

  function onInput(value) {
    setSwap(account.actor, swap.handle, value);
    if (!suggests) return;
    stop();
    // A suggestion that was just picked arrives whole: there is nothing more to search for.
    if (people.some((person) => person.handle === value)) return;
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
      if (!signal.aborted) people = found;
    }, 250);
  }

  $effect(() => stop);
</script>

<div class="handle-swap" data-unresolved={swap.replacement ? undefined : ""}>
  <label for={id}>Mention {swap.handle} as</label>
  <div class="field">
    <input
      {id}
      type="text"
      list={suggests ? `${id}-suggestions` : undefined}
      autocomplete="off"
      autocapitalize="none"
      autocorrect="off"
      spellcheck="false"
      placeholder="{swap.example} or a link"
      value={swap.replacement}
      oninput={(event) => onInput(event.currentTarget.value)}
    >
    {#if suggests}
      <datalist id="{id}-suggestions">
        {#each people as person (person.handle)}
          <option value={person.handle}>{person.name}</option>
        {/each}
      </datalist>
    {/if}
    <button type="button" onclick={() => openFinder(account.actor, swap.handle)}>Find</button>
  </div>
  <button type="button" onclick={() => setSwap(account.actor, swap.handle, swap.handle)}>Keep as text</button>
</div>
