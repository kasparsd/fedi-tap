<script>
  // The post or profile being acted on, or, while the first link is still opening, a placeholder
  // that says what is being opened.
  import ActionIcon from "./ActionIcon.svelte";

  // `preview`: read before sign-in, so Follow is shown but can't be pressed yet.
  let { object = null, host = "", preview = false } = $props();
</script>

{#if object}
  <article id="target-card" class="post">
    {#if object.notice}<p id="target-notice" class="quiet" role="note">{object.notice}</p>{/if}
    <div class="byline">
      <div>
        {#if object.name}<strong id="target-name">{object.name}</strong>{/if}
        <p id="target-meta" class="quiet">
          {#if object.handle}<span>{object.handle}</span>{/if}
          <!-- One line: when it was written, and where to read it. A profile has no date. -->
          <span>
            {#if object.date}{object.date} ·{" "}{/if}<a id="target-link" href={object.link} target="_blank" rel="noopener noreferrer">View on {new URL(object.link).hostname}</a>
          </span>
        </p>
      </div>
      {#if preview && object.author}
        <button type="button" data-action="follow" disabled><ActionIcon name="follow" />Follow</button>
      {/if}
    </div>
    {#if object.excerpt}<p id="target-excerpt">{object.excerpt}</p>{/if}
  </article>
{:else}
  <article id="target-loading" class="post" aria-busy="true">
    <h2 class="sr">Loading {host}…</h2>
    <div class="skeleton" aria-hidden="true">
      <div class="byline">
        <div><span></span><span></span><span></span></div>
        <span class="follow"></span>
      </div>
      <div><span></span><span></span><span></span></div>
    </div>
  </article>
{/if}
