<script>
  // SwiftUI: TextEditor(text:) with an overlay Text for the placeholder. `limit` 0 means no counter here (the composer shows
  // the characters left in its keyboard bar). `counterNote` names the strictest server.
  /** @type {{ value?: string, placeholder?: string, limit?: number, counterNote?: string, label?: string, rows?: number, id?: string, autofocus?: boolean, used?: number }} */
  let { value = $bindable(""), placeholder = "", limit = 0, counterNote = "", label = "Post text", rows = 5, id = "te", used = undefined } = $props();
  const n = $derived(used ?? value.length);
  const left = $derived(limit - n);
</script>

<div class="te">
  <label class="vh" for={id}>{label}</label>
  <textarea {id} bind:value {placeholder} {rows} aria-describedby={limit ? `${id}-count` : undefined}></textarea>
  {#if limit}
    <div id="{id}-count" class="count" class:over={left < 0} class:near={left >= 0 && left < 20}>
      {left < 0 ? `${-left} over` : `${left} left`}{counterNote ? `, ${counterNote}` : ""}
    </div>
  {/if}
</div>

<style>
  .te {
    position: relative;
  }
  textarea {
    display: block;
    width: 100%;
    box-sizing: border-box;
    min-height: 6em;
    padding: 0.6em var(--inset) 0.2em;
    border: 0;
    background: transparent;
    resize: none;
    font: inherit;
    color: var(--label);
    line-height: 1.35;
  }
  textarea:focus {
    outline: none;
  }
  textarea::placeholder {
    color: var(--label3);
  }
  .count {
    padding: 0 var(--inset) 0.6em;
    font-size: 0.8em;
    color: var(--label2);
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .count.near {
    color: var(--orange);
  }
  .count.over {
    color: var(--red);
    font-weight: 600;
  }
  .vh {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
</style>
