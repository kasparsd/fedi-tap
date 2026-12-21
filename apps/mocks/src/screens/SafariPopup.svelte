<script>
  // The Safari extension popup (version 1.1): the Share card for the current tab. It is HTML and JavaScript, not SwiftUI,
  // so it is built to look like system controls: the system font, system colours and `color-scheme`, grouped inset rows of at
  // least 44 px (a vertical list, never a row of cramped buttons), `prefers-reduced-motion`. No brand header: Safari already
  // shows the extension's name and icon (above the popup on iPhone, the toolbar button on Mac), and the icon's state is in the
  // headline and the toolbar badge, with a text alternative. Requests go to the native handler in the app bundle
  // (`SafariWebExtensionHandler`, native messaging), which reads the shared Keychain; tokens never enter this JavaScript.
  // Credit: the resolution states follow FediFox (github.com/pfefferle/fedifox) and the ActivityPub HTML discovery link
  // (`<link rel="alternate" type="application/activity+json">`).
  import { useWorld } from "../devices/context.js";
  import Icon from "../kit/Icon.svelte";

  const w = useWorld();
  const id = $derived(w.ui.hostTarget);
  const t = $derived(w.target(id));
  const a = $derived(t?.author);
  const res = $derived(w.resolution(id));
  const r = $derived(w.reaction(id));
  const kind = $derived(t?.kind === "profile" || t?.kind === "remote" ? "Profile" : "Post");
  const who = $derived(a ? `@${a.handle}@${a.server}` : "");
  const status = $derived(w.ui.status);
  const mastodon = $derived(w.active?.api === "mastodon");
  const headline = $derived(
    w.ui.sx.checking
      ? "Checking this page…"
      : res === "found-on-page"
        ? `${kind} by ${who} on ${a?.server}. Found on this page.`
        : res === "found-via-server"
          ? `${kind} by ${who}. Found through ${w.active?.server}.`
          : res === "author-only"
            ? `This article isn’t on the Fediverse. Its author is: ${t?.creator}.`
            : res === "none"
              ? "Not on the Fediverse."
              : `Couldn’t check this page. ${w.network === "offline" ? "You’re offline." : `${w.active?.server} didn’t answer.`}`,
  );
  const labels = { like: ["Like", "Liked", "heart", "var(--pink)"], repost: ["Repost", "Reposted", "arrow.2.squarepath", "var(--green)"], bookmark: ["Bookmark", "Bookmarked", "bookmark", "var(--orange)"] };
</script>

{#snippet toggle(/** @type {'like'|'repost'|'bookmark'} */ k)}
  {@const on = w.isOn(k, id)}
  <button class="row" aria-pressed={on} style:--c={labels[k][3]} onclick={() => w.act(k, id)}>
    <Icon name={labels[k][2]} filled={on} /><span>{on ? labels[k][1] : labels[k][0]}</span>
  </button>
{/snippet}

<div class="popup" role="dialog" aria-label="FediTap">
  {#if w.here.length > 1}
    <label class="acct">
      <span>Account</span>
      <select value={w.activeId} onchange={(e) => w.switchAccount(/** @type {HTMLSelectElement} */ (e.currentTarget).value)}>
        {#each w.here as acc}<option value={acc.id}>{w.full(acc)}</option>{/each}
      </select>
    </label>
  {/if}
  {#if w.ui.sx.weblink}<p class="via">Opened from a <code>web+activitypub:</code> link.</p>{/if}
  <p class="head" class:bad={res === "failed" && !w.ui.sx.checking} role="status">{headline}</p>

  {#if !w.ui.sx.checking}
    {#if (res === "found-on-page" || res === "found-via-server") && a}
      <div class="card">
        <strong>{a.name}</strong>
        <span class="h">{who}</span>
        {#if t?.text}<p>{t.text}</p>{/if}
        {#if t?.kind === "profile" && t.author?.bio}<p>{t.author.bio}</p>{/if}
      </div>
      <div class="list">
        {#if t?.kind === "post"}
          {@render toggle("like")}
          {@render toggle("repost")}
          {#if mastodon}{@render toggle("bookmark")}{/if}
          <button class="row" onclick={() => w.openReply()}><Icon name="arrowshape.turn.up.left" /><span>Reply</span></button>
        {:else}
          <button class="row" aria-pressed={r.follow !== "no"} style:--c="var(--tint)" onclick={() => w.act("follow", id)}>
            <Icon name={r.follow === "no" ? "person.badge.plus" : "person.fill.checkmark"} /><span>{r.follow === "yes" ? "Following" : r.follow === "requested" ? "Follow requested" : "Follow"}</span>
          </button>
          <button class="row"><Icon name="at" /><span>Mention</span></button>
        {/if}
      </div>
    {:else if res === "author-only"}
      <div class="list">
        <button class="row"><Icon name="person.badge.plus" /><span>Follow</span></button>
        <button class="row"><Icon name="at" /><span>Mention</span></button>
        <button class="row"><Icon name="square.and.pencil" /><span>Write a Post with This Link</span></button>
      </div>
    {:else if res === "none"}
      <div class="list"><button class="row"><Icon name="square.and.pencil" /><span>Write a Post with This Link</span></button></div>
    {:else}
      <div class="list"><button class="row"><Icon name="arrow.clockwise" /><span>Try Again</span></button></div>
    {/if}
  {/if}
  {#if status}
    <p class="status" role="status" class:bad={status.tone === "bad"}>{status.text}{#if status.retry} <button class="retry" onclick={() => w.retryStatus()}>Retry</button>{/if}</p>
  {/if}
</div>

<style>
  .popup {
    box-sizing: border-box;
    width: 100%;
    padding: 1em;
    font-family: -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
    font-size: 0.95em;
    line-height: 1.4;
    background: var(--bg-grouped, var(--web-bg));
    color: var(--label);
    display: flex;
    flex-direction: column;
    gap: 0.8em;
  }
  .acct {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6em;
    font-size: 0.92em;
    color: var(--label2);
  }
  .acct select {
    font: inherit;
    max-width: 14em;
    min-height: 2.75em;
    padding: 0 0.6em;
    border: 0;
    border-radius: 0.6em;
    background: var(--fill2);
    color: var(--tint);
  }
  .via {
    font-size: 0.85em;
    color: var(--label2);
    margin: 0;
  }
  .head {
    margin: 0;
    font-weight: 600;
  }
  .head.bad {
    color: var(--orange);
  }
  .card {
    border-radius: 0.8em;
    background: var(--cell);
    padding: 0.8em 0.9em;
    display: flex;
    flex-direction: column;
  }
  .card p {
    margin: 0.4em 0 0;
  }
  .h {
    font-size: 0.85em;
    color: var(--label2);
  }
  .list {
    border-radius: 0.8em;
    background: var(--cell);
    overflow: hidden;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 0.7em;
    width: 100%;
    min-height: 2.9em;
    padding: 0 0.9em;
    border: 0;
    border-top: 0.5px solid var(--sep);
    background: transparent;
    font: inherit;
    text-align: left;
    color: var(--tint);
  }
  .row:first-child {
    border-top: 0;
  }
  .row[aria-pressed="true"] {
    color: var(--c, var(--tint));
    font-weight: 600;
  }
  .row:active {
    background: var(--fill);
  }
  .status {
    margin: 0;
    font-size: 0.85em;
    color: var(--label2);
  }
  .status.bad {
    color: var(--orange);
  }
  .retry {
    border: 0;
    background: none;
    color: var(--tint);
    font: inherit;
    padding: 0.6em 0.3em;
  }
  code {
    font-size: 0.9em;
  }
  @media (prefers-reduced-motion: reduce) {
    .row {
      transition: none;
    }
  }
</style>
