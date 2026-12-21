<script>
  // The Safari extension popup (version 1.1): the Share card for the current tab. It is HTML and JavaScript, not SwiftUI,
  // so it is built to look like system controls: the system font, system colours and `color-scheme`, grouped inset rows of at
  // least 44 px (a vertical list, never a row of cramped buttons), `prefers-reduced-motion`. No brand header: Safari already
  // shows the extension's name and icon (above the popup on iPhone, the toolbar button on Mac), and the icon's state is in the
  // headline and the toolbar badge, with a text alternative. One group of rows per connected account (no account picker): each
  // shows that account's own state, and loads, fails or says "Session ended" on its own. Requests go to the native handler in the app bundle
  // (`SafariWebExtensionHandler`, native messaging), which reads the shared Keychain; tokens never enter this JavaScript.
  // Notices follow the same four scopes as the native cards, drawn in HTML: an account's own trouble is a notice row at the
  // bottom of its group (divider, symbol, one footnote sentence, one plain action), accounts that can't act on the link are
  // one "Other Accounts" group with the reason once in a footer and Post Link once, how the page was found is a footer under the
  // card, and nothing to show at all is a centred symbol, title, sentence and one action.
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
  const status = $derived(w.ui.status);
  const accounts = $derived(w.cardAccounts);
  const checking = $derived(w.ui.sx.checking);
  const found = $derived(w.foundWords(id));
  const hasPost = $derived((res === "found-on-page" || res === "from-link" || res === "found-via-server") && !!a);
  const headline = $derived(
    checking ? "Checking this page…" : t?.page ? `This page names ${w.pageNames(id)}.` : hasPost ? `${found} by ${who}` : res === "author-only" ? `Written by ${t?.creator}` : "",
  );
  /** How the post was found: the footer under the card. */
  const how = $derived(
    res === "found-on-page" ? "Found on this page." : res === "from-link" ? "Found from the link." : res === "found-via-server" ? `Found through ${w.active?.server}.` : res === "author-only" ? "This article isn’t on the Fediverse, but its author is." : "",
  );
  /** Nothing to show at all: a ContentUnavailableView. */
  const cu = $derived(
    res === "none"
      ? { icon: "globe", title: "Nothing to Act On Here", text: "This link isn’t a post FediTap can find on the Fediverse or Bluesky.", action: "Open in Browser" }
      : res === "failed"
        ? w.network === "offline"
          ? { icon: "wifi.slash", title: "No Internet Connection", text: "FediTap needs a connection to look up this link.", action: "Try Again" }
          : { icon: "exclamationmark.triangle", title: `Can’t Reach ${w.active?.server}`, text: "The server may be down or may not allow this link.", action: "Try Again" }
        : null,
  );
  const cards = $derived(accounts.filter((x) => w.cardState(x.id) !== "unavailable"));
  const others = $derived(accounts.filter((x) => w.cardState(x.id) === "unavailable"));
  const theirs = $derived(NETWORKS[t?.on?.[0] ?? "fediverse"]);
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
  <button class="row" class:requested={fr.follow === "requested"} aria-pressed={fr.follow !== "no"} onclick={() => w.act("follow", id, acc)}>
    <Icon name={fr.follow === "no" ? "person.badge.plus" : fr.follow === "requested" ? "clock" : "person.fill.checkmark"} /><span>{fr.follow === "yes" ? "Following" : fr.follow === "requested" ? "Requested" : "Follow"}</span>
  </button>
{/snippet}

<div class="popup" role="dialog" aria-label="FediTap" bind:this={el}>
  {#if headline}<p class="head" role="status">{headline}</p>{/if}

  {#if !checking}
    {#if hasPost}
      <div>
        <div class="card">
          {#if t?.page}
            <strong>{t.title}</strong>
            <span class="h">{t.site}</span>
          {:else}
            <strong>{a?.name}</strong>
            <span class="h">{who}</span>
            {#if t?.text}<p>{t.text}</p>{/if}
          {/if}
          {#if t?.kind === "profile" && t.author?.bio}<p>{t.author.bio}</p>{/if}
        </div>
        {#if how}<p class="foot">{how}</p>{/if}
      </div>
      {#each cards as acc (acc.id)}
        {@const st = w.cardState(acc.id)}
        {@const acts = w.actsOn(id, acc)}
        <section class="acct" aria-label="Actions as {w.full(acc)}">
          <h2><Avatar name={acc.name} hue={acc.hue} size="1.9em" /><span>{w.full(acc)}{acts || acc.serverKind !== "Mastodon" ? ` · ${acts || acc.serverKind}` : ""}</span></h2>
          <div class="list">
            {#if st === "loading"}
              <p class="cn" role="status"><span class="sym"><Icon name="arrow.clockwise" size="1.05em" /></span><span class="txt">Looking Up on {acc.server}…</span></p>
            {:else if st === "failed"}
              <p class="cn" role="alert"><span class="sym"><Icon name="wifi.exclamationmark" size="1.05em" /></span><span class="txt">Can’t Reach {acc.server}</span><button class="retry" onclick={() => w.retryLookup(acc.id)}>Try Again</button></p>
            {:else if st === "ended"}
              <p class="cn" role="alert"><span class="sym"><Icon name="person.crop.circle.badge.exclamationmark" size="1.05em" /></span><span class="txt">Signed Out</span><button class="retry" onclick={() => w.reconnect(acc.id, "ext")}>Sign In</button></p>
            {:else if t?.kind === "post"}
              {#each ["like", "repost", "bookmark"] as k}
                {#if w.can(acc, /** @type {'like'|'repost'|'bookmark'} */ (k))}{@render toggle(/** @type {'like'|'repost'|'bookmark'} */ (k), acc.id)}{/if}
              {/each}
              {#if w.can(acc, "reply")}<button class="row" onclick={() => w.openReply("ext", acc.id)}><Icon name="arrowshape.turn.up.left" /><span>Reply</span></button>{/if}
              {#if w.can(acc, "follow") && !t?.page}{@render follow(acc.id)}{/if}
            {:else}
              <div data-follow>{@render follow(acc.id)}</div>
              {#if w.can(acc, "reply")}<button class="row" onclick={() => w.openMention(acc.id)}><Icon name="at" /><span>Mention</span></button>{/if}
            {/if}
            {#if status && status.accountId === acc.id}
              <p class="cn" role={status.tone === "bad" ? "alert" : "status"}>
                <span class="sym" class:bad={status.tone === "bad"}><Icon name={status.tone === "bad" ? "exclamationmark.circle.fill" : "checkmark"} size="1.05em" /></span>
                <span class="txt" class:bad={status.tone === "bad"}>{status.text}</span>
                {#if status.retry}<button class="retry" onclick={() => w.retryStatus()}>Try Again</button>{:else if status.view}<button class="retry" onclick={() => w.viewReply()}>View Reply</button>{/if}
              </p>
            {/if}
          </div>
        </section>
      {/each}
      {#if others.length}
        <section class="acct" aria-label="Other accounts">
          <h2><span>Other Accounts</span></h2>
          <div class="list">
            {#each others as acc (acc.id)}
              <div class="mini"><Avatar name={acc.name} hue={acc.hue} size="1.6em" /><span class="mh">{w.full(acc)}</span><span class="svc">{acc.serverKind}</span></div>
            {/each}
            {#if t?.url}<button class="row" onclick={() => w.openWrite("ext", others[0].id)}><Icon name="square.and.pencil" /><span>Post Link</span></button>{/if}
          </div>
          <p class="foot">This link is a {theirs.post}. {others.length === 1 ? "This account isn’t" : "These accounts aren’t"} on {theirs.name}, so {others.length === 1 ? "it" : "they"} can’t like, reply or follow here{t?.url ? ", but any of them can post the link" : ""}.</p>
        </section>
      {/if}
    {:else if res === "author-only"}
      <div>
        <div class="list">
          <button class="row"><Icon name="person.badge.plus" /><span>Follow</span></button>
          <button class="row"><Icon name="at" /><span>Mention</span></button>
          <button class="row"><Icon name="square.and.pencil" /><span>Write a Post with This Link</span></button>
        </div>
        <p class="foot">{how}</p>
      </div>
    {:else if cu}
      <div class="cu" role="group" aria-label={cu.title}>
        <span class="cui"><Icon name={cu.icon} size="2.2em" /></span>
        <strong>{cu.title}</strong>
        <span class="h">{cu.text}</span>
        <button class="retry big"><Icon name={cu.action === "Try Again" ? "arrow.clockwise" : "arrow.up.forward.app"} /> {cu.action}</button>
      </div>
    {/if}
  {/if}
  {#if status && !status.accountId}
    <p class="foot" role="status">{status.text}</p>
  {/if}
  {#if w.ui.sx.weblink}<p class="foot">Opened from a <code>web+activitypub:</code> link.</p>{/if}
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
    gap: var(--section-gap);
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
  .head {
    margin: 0;
    font-weight: 600;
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
  .row.requested {
    color: var(--label2);
  }
  .row:active {
    background: var(--fill);
  }
  .retry {
    border: 0;
    background: none;
    color: var(--tint);
    font: inherit;
    padding: 0.6em 0.3em;
  }
  /* CardNotice, in HTML: divider, symbol column as wide as the avatar, one footnote sentence, one plain action. */
  .cn {
    display: flex;
    align-items: center;
    gap: 0.7em;
    margin: 0;
    min-height: 2.9em;
    padding: 0.4em 0.9em;
    box-sizing: border-box;
    border-top: 0.5px solid var(--sep);
    font-size: 0.85em;
    line-height: 1.3;
    color: var(--label2);
  }
  .cn:first-child {
    border-top: 0;
  }
  .cn .sym {
    flex: none;
    width: 1.6em;
    display: inline-flex;
    justify-content: center;
  }
  .cn .sym.bad,
  .cn .txt.bad {
    color: var(--red);
  }
  .cn .txt {
    flex: 1;
    min-width: 0;
  }
  .cn .retry {
    flex: none;
    padding: 0.5em 0 0.5em 0.4em;
    font-size: 1.05em;
  }
  /* SectionFooter: footnote, secondary label, no box. */
  .foot {
    margin: 0.45em 0 0;
    padding: 0 0.9em;
    font-size: 0.82em;
    line-height: 1.35;
    color: var(--label2);
  }
  /* Compact rows of the "Other Accounts" group. */
  .mini {
    display: flex;
    align-items: center;
    gap: 0.7em;
    min-height: 2.5em;
    padding: 0.2em 0.9em;
    border-top: 0.5px solid var(--sep);
  }
  .mini:first-child {
    border-top: 0;
  }
  .mh {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .svc {
    color: var(--label2);
    font-size: 0.88em;
  }
  /* ContentUnavailableView in HTML. */
  .cu {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 0.35em;
    padding: 1em 0.5em;
  }
  .cui {
    color: var(--label2);
  }
  .retry.big {
    margin-top: 0.4em;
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
