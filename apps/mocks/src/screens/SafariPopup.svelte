<script>
  // The Safari extension popup (version 1.1): the Share card for the current tab. It is HTML and JavaScript,
  // not SwiftUI, and looks like the FediTap web app inside Safari’s popover: flat, bordered buttons, system font.
  // Requests go to the native handler in the app bundle (`SafariWebExtensionHandler`, native messaging), which
  // reads the shared Keychain; tokens never enter this JavaScript. Credit: the resolution states follow FediFox
  // (github.com/pfefferle/fedifox) and the ActivityPub HTML discovery link (`<link rel="alternate" type="application/activity+json">`).
  import { useWorld } from "../devices/context.js";
  import { iconState } from "./sx.js";

  const w = useWorld();
  const id = $derived(w.ui.hostTarget);
  const t = $derived(w.target(id));
  const a = $derived(t?.author);
  const res = $derived(w.resolution(id));
  const st = $derived(iconState(w));
  const r = $derived(w.reaction(id));
  const kind = $derived(t?.kind === "profile" || t?.kind === "remote" ? "Profile" : "Post");
  const who = $derived(a ? `@${a.handle}@${a.server}` : "");
  const toast = $derived(w.ui.toast);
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
</script>

<div class="popup" role="dialog" aria-label="FediTap">
  <header>
    <span class="logo"><abbr title="fedi">⁂</abbr>tap</span>
    {#if w.here.length > 1}<span class="as">Acting as {w.full(w.active)}</span>{/if}
  </header>
  {#if w.ui.sx.weblink}<p class="via">Opened from a <code>web+activitypub:</code> link.</p>{/if}
  <p class="head" class:bad={res === "failed" && !w.ui.sx.checking} role="status">{headline}</p>
  <p class="state">Icon: {st.words}</p>

  {#if !w.ui.sx.checking}
    {#if (res === "found-on-page" || res === "found-via-server") && a}
      <div class="card">
        <strong>{a.name}</strong>
        <span class="h">{who}</span>
        {#if t?.text}<p>{t.text}</p>{/if}
        {#if t?.kind === "profile" && t.author?.bio}<p>{t.author.bio}</p>{/if}
      </div>
      <div class="btns">
        {#if t?.kind === "post"}
          <button aria-pressed={r.liked} onclick={() => (r.liked ? w.toggleOff("like", id) : w.act("like", id))}>{r.liked ? "Liked" : "Like"}</button>
          <button aria-pressed={r.reposted} onclick={() => (r.reposted ? w.toggleOff("repost", id) : w.act("repost", id))}>{r.reposted ? "Reposted" : "Repost"}</button>
          {#if w.active?.api === "mastodon"}<button aria-pressed={r.bookmarked} onclick={() => (r.bookmarked ? w.toggleOff("bookmark", id) : w.act("bookmark", id))}>{r.bookmarked ? "Bookmarked" : "Bookmark"}</button>{/if}
          <button onclick={() => w.openReply()}>Reply</button>
        {:else}
          <button aria-pressed={r.follow !== "no"} onclick={() => (r.follow === "no" ? w.act("follow", id) : w.toggleOff("follow", id))}>{r.follow === "yes" ? "Following" : r.follow === "requested" ? "Follow requested" : "Follow"}</button>
          <button>Mention</button>
        {/if}
      </div>
    {:else if res === "author-only"}
      <div class="btns">
        <button>Follow</button>
        <button>Mention</button>
        <button class="wide">Write a post with this link</button>
      </div>
    {:else if res === "none"}
      <div class="btns"><button class="wide">Write a post with this link</button></div>
    {:else}
      <div class="btns"><button class="wide">Try again</button></div>
    {/if}
  {/if}
  {#if toast}
    <p class="status" role="status">{toast.text}{#if toast.undo} <button class="undo" onclick={() => w.undo()}>Undo</button>{/if}</p>
  {/if}
</div>

<style>
  .popup {
    box-sizing: border-box;
    width: 100%;
    padding: 1em;
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 0.95em;
    line-height: 1.45;
    background: var(--web-bg);
    color: var(--label);
    display: flex;
    flex-direction: column;
    gap: 0.6em;
  }
  header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5em;
  }
  .logo {
    font-weight: 600;
  }
  .logo abbr {
    text-decoration: none;
  }
  .as,
  .state,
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
    border: 1px solid var(--sep);
    border-radius: 0.5em;
    padding: 0.7em;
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
  .btns {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5em;
  }
  .btns button {
    flex: 1 1 6em;
    min-height: 2.5em;
    padding: 0 0.8em;
    border: 1px solid var(--sep);
    border-radius: 0.5em;
    background: var(--fill2);
    font: inherit;
    color: var(--label);
  }
  .btns .wide {
    flex-basis: 100%;
  }
  .btns button[aria-pressed="true"] {
    border-color: var(--tint);
    color: var(--tint);
    font-weight: 600;
    background: var(--tint-soft);
  }
  .status {
    margin: 0;
    font-size: 0.88em;
    color: var(--label2);
  }
  .undo {
    border: 0;
    background: none;
    color: var(--tint);
    font: inherit;
    text-decoration: underline;
    padding: 0;
  }
  code {
    font-size: 0.9em;
  }
</style>
