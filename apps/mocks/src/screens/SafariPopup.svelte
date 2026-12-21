<script>
  // The Safari extension popup (version 1.1): the Share card for the current tab. It is HTML and JavaScript, not SwiftUI,
  // so it is built to look like system controls: the system font, system colours and `color-scheme`, grouped inset rows of at
  // least 44 px (a vertical list, never a row of cramped buttons), `prefers-reduced-motion`. No brand header: Safari already
  // shows the extension's name and icon (above the popup on iPhone, the toolbar button on Mac), and the icon's state is in the
  // headline and the toolbar badge, with a text alternative. One group of rows per connected account (no account picker): each
  // shows that account's own state, and loads, fails or says "Session ended" on its own. Requests go to the native handler in the app bundle
  // (`SafariWebExtensionHandler`, native messaging), which reads the shared Keychain; tokens never enter this JavaScript.
  // Credit: the resolution states follow FediFox (github.com/pfefferle/fedifox) and the ActivityPub HTML discovery link
  // (`<link rel="alternate" type="application/activity+json">`).
  import { useWorld } from "../devices/context.js";
  import Avatar from "../kit/Avatar.svelte";
  import Icon from "../kit/Icon.svelte";
  import { NETWORKS, addr } from "../model/fixtures.js";

  const w = useWorld();
  const id = $derived(w.ui.hostTarget);
  const t = $derived(w.target(id));
  const a = $derived(t?.author);
  const res = $derived(w.resolution(id));
  const who = $derived(a ? addr(a) : "");
  const found = $derived(w.foundWords(id));
  const status = $derived(w.ui.status);
  const accounts = $derived(w.cardAccounts);
  const headline = $derived(
    w.ui.sx.checking
      ? "Checking this page…"
      : res === "found-on-page" && t?.page
        ? `${found === "Both" ? "Both found on this page: " : "Found on this page: "}${w.pageNames(id)}.`
        : res === "found-on-page"
          ? `${found} by ${who}. Found on this page.`
          : res === "from-link"
            ? `${found} by ${who}. Found from the link.`
            : res === "found-via-server"
              ? `${found} by ${who}. Found through ${w.active?.server}.`
              : res === "author-only"
                ? `This article isn’t on the Fediverse. Its author is: ${t?.creator}.`
                : res === "none"
                  ? "Nothing to act on here."
                  : `Couldn’t check this page. ${w.network === "offline" ? "You’re offline." : `${w.active?.server} didn’t answer.`}`,
  );
  /** The foreign server's Follow dialog opens the popup with the account cards scrolled to Follow. */
  let el = $state(/** @type {HTMLElement|null} */ (null));
  $effect(() => {
    if (t?.kind === "remote" && el) el.querySelector("[data-follow]")?.scrollIntoView({ block: "center" });
  });
  const labels = { like: ["Like", "Liked", "heart"], repost: ["Repost", "Reposted", "arrow.2.squarepath"], bookmark: ["Bookmark", "Bookmarked", "bookmark"] };
</script>

{#snippet toggle(/** @type {'like'|'repost'|'bookmark'} */ k, /** @type {string} */ acc)}
  {@const on = w.isOn(k, id, acc)}
  <button class="row" aria-pressed={on} aria-label="{on ? labels[k][1] : labels[k][0]}, as {w.full(w.account(acc) ?? null)}" onclick={() => w.act(k, id, acc)}>
    <Icon name={labels[k][2]} filled={on} /><span>{on ? labels[k][1] : labels[k][0]}</span>
  </button>
{/snippet}

{#snippet follow(/** @type {string} */ acc)}
  {@const fr = w.reaction(id, acc)}
  <button class="row" aria-pressed={fr.follow !== "no"} onclick={() => w.act("follow", id, acc)}>
    <Icon name={fr.follow === "no" ? "person.badge.plus" : fr.follow === "requested" ? "person.badge.clock" : "person.fill.checkmark"} /><span>{fr.follow === "yes" ? "Following" : fr.follow === "requested" ? "Follow Requested" : "Follow"}</span>
  </button>
{/snippet}

<div class="popup" role="dialog" aria-label="FediTap" bind:this={el}>
  {#if w.ui.sx.weblink}<p class="via">Opened from a <code>web+activitypub:</code> link.</p>{/if}
  <p class="head" class:bad={res === "failed" && !w.ui.sx.checking} role="status">{headline}</p>

  {#if !w.ui.sx.checking}
    {#if (res === "found-on-page" || res === "from-link" || res === "found-via-server") && a}
      <div class="card">
        {#if t?.page}
          <strong>{t.title}</strong>
          <span class="h">{t.site}</span>
        {:else}
          <strong>{a.name}</strong>
          <span class="h">{who}</span>
          {#if t?.text}<p>{t.text}</p>{/if}
        {/if}
        {#if t?.kind === "profile" && t.author?.bio}<p>{t.author.bio}</p>{/if}
      </div>
      {#each accounts as acc (acc.id)}
        {@const st = w.cardState(acc.id)}
        <section class="acct" aria-label="Actions as {w.full(acc)}">
          <h2><Avatar name={acc.name} hue={acc.hue} size="1.9em" /><span>{w.full(acc)}{acc.serverKind === "Mastodon" ? "" : ` · ${acc.serverKind}`}</span></h2>
          <div class="list">
            {#if st === "loading"}
              <p class="note" role="status">Looking up on {acc.server}…</p>
            {:else if st === "failed"}
              <p class="note bad" role="alert">Couldn’t reach {acc.server}. <button class="retry" onclick={() => w.retryLookup(acc.id)}>Retry</button></p>
            {:else if st === "ended"}
              <p class="note bad" role="alert">Session ended <button class="retry" onclick={() => w.reconnect(acc.id, "ext")}>Connect in FediTap</button></p>
            {:else if st === "unavailable"}
              <p class="note" role="status">Not on {NETWORKS[acc.network].name}. This link is a {NETWORKS[t?.on?.[0] ?? "fediverse"].post}.</p>
              <button class="row" onclick={() => w.openWrite("ext", acc.id)}><Icon name="square.and.pencil" /><span>Post Link</span></button>
            {:else if t?.kind === "post"}
              {#if w.actsOn(id, acc)}<p class="note on">Acts on the {w.actsOn(id, acc)}</p>{/if}
              {#each ["like", "repost", "bookmark"] as k}
                {#if w.can(acc, /** @type {'like'|'repost'|'bookmark'} */ (k))}{@render toggle(/** @type {'like'|'repost'|'bookmark'} */ (k), acc.id)}{/if}
              {/each}
              {#if w.can(acc, "reply")}<button class="row" onclick={() => w.openReply("ext", acc.id)}><Icon name="arrowshape.turn.up.left" /><span>Reply</span></button>{/if}
              {#if w.can(acc, "follow") && !t?.page}{@render follow(acc.id)}{/if}
            {:else}
              <div data-follow>{@render follow(acc.id)}</div>
              {#if w.can(acc, "reply")}<button class="row" onclick={() => w.openMention(acc.id)}><Icon name="at" /><span>Mention</span></button>{/if}
            {/if}
          </div>
        </section>
      {/each}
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
    background: var(--bg-grouped);
    color: var(--label);
    display: flex;
    flex-direction: column;
    gap: 0.8em;
  }
  .acct {
    display: flex;
    flex-direction: column;
    gap: 0.4em;
  }
  .acct h2 {
    display: flex;
    align-items: center;
    gap: 0.5em;
    margin: 0;
    padding: 0 0.2em;
    font-size: 0.85em;
    font-weight: 400;
    color: var(--label2);
    overflow-wrap: anywhere;
  }
  .note {
    margin: 0;
    padding: 0.7em 0.9em;
    min-height: 2.9em;
    box-sizing: border-box;
    font-size: 0.92em;
    color: var(--label2);
  }
  .note.on {
    min-height: 0;
    padding-bottom: 0.2em;
  }
  .note.bad {
    color: var(--label2);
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
    color: var(--label);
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
    color: var(--tint);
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
    color: var(--label2);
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
