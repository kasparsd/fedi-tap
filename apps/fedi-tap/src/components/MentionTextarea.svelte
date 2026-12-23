<script>
  // A writing box that suggests people for the "@name" being typed: the matches are listed under the words,
  // and picking one (a tap, or the arrows with Enter or Tab) writes its handle in. A `datalist` can't do this
  // for a textarea, so the list is the page's own.
  import { tick } from "svelte";
  import { applyMention, mentionAt } from "../lib/compose.js";
  import { suggestMentions } from "../state.svelte.js";

  let { mode, actor = null, value, onwrite, id, ...rest } = $props();

  let people = $state.raw([]);
  let active = $state(0);
  let field = $state();
  let typed = null;
  let timer;
  let asked;

  function close() {
    clearTimeout(timer);
    asked?.abort();
    people = [];
  }

  function look() {
    clearTimeout(timer);
    asked?.abort();
    typed = field.selectionStart === field.selectionEnd ? mentionAt(field.value, field.selectionStart) : null;
    if (!typed) {
      people = [];
      return;
    }
    const { query } = typed;
    timer = setTimeout(async () => {
      asked = new AbortController();
      const { signal } = asked;
      const found = await suggestMentions(mode, actor, query, signal);
      if (signal.aborted) return;
      people = found;
      active = 0;
    }, 250);
  }

  async function choose(handle) {
    const written = applyMention(field.value, typed, handle);
    close();
    onwrite(written.text);
    await tick();
    field.focus();
    field.setSelectionRange(written.caret, written.caret);
  }

  function onKeydown(event) {
    if (!people.length || event.isComposing) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) active = (active + step + people.length) % people.length;
    else if (event.key === "Enter" || (event.key === "Tab" && !event.shiftKey)) void choose(people[active].handle);
    else if (event.key === "Escape") close();
    else return;
    // Escape closes the list only, not the composer around it.
    event.preventDefault();
    event.stopPropagation();
  }

  $effect(() => close);
</script>

<textarea
  bind:this={field}
  {id}
  {...rest}
  {value}
  aria-autocomplete="list"
  aria-controls={people.length ? `${id}-people` : undefined}
  aria-activedescendant={people.length ? `${id}-person-${active}` : undefined}
  oninput={(event) => {
    onwrite(event.currentTarget.value);
    look();
  }}
  onkeydown={onKeydown}
  onclick={close}
  onblur={close}
></textarea>
{#if people.length}
  <ul id="{id}-people" class="suggestions" role="listbox" aria-label="People to mention">
    {#each people as person, index (person.handle)}
      <li role="presentation">
        <!-- Keeping the press from moving focus keeps the keyboard up, and the list in place for the tap. -->
        <button
          type="button"
          role="option"
          id="{id}-person-{index}"
          class="person"
          tabindex="-1"
          aria-selected={index === active}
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
<p class="sr" role="status">{people.length ? `${people.length} people suggested. Use the arrows and Enter.` : ""}</p>
