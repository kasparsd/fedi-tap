<script>
  // The web page the person is looking at in Safari (made up). Not a FediTap screen; it exists so the mocks
  // can show the Share sheet opening on a real-looking source: a post page, a profile, an article, a recipe.
  import { useWorld } from "../devices/context.js";
  import { addr } from "../model/fixtures.js";
  import Mark from "../kit/Mark.svelte";
  import Avatar from "../kit/Avatar.svelte";
  import Thumb from "../kit/Thumb.svelte";

  /** @type {{ targetId: string }} */
  let { targetId } = $props();
  const w = useWorld();
  const t = $derived(w.target(targetId));
  const failing = $derived(t?.kind === "failing");
  const followed = $derived(w.accounts.some((x) => w.reaction(targetId, x.id).follow !== "no"));
  const a = $derived(t?.author ?? { name: "Sam Weaver", handle: "sam", server: "down.example", hue: 25 });
</script>

<div class="page" data-kind={t?.kind}>
  {#if t?.kind === "article" || t?.kind === "plain" || t?.page}
    <div class="site">{t.site}</div>
    <h1>{t.title}</h1>
    {#if t.byline}<div class="by">By {t.byline} · 6 min read</div>{/if}
    <div class="hero"><Thumb hue={t.kind === "plain" ? 25 : 215} scene={t.kind === "plain" ? "food" : "sky"} radius="0.6em" ratio="16 / 8" /></div>
    {#if t.page}
      <p>{t.summary}</p>
      <p>Pick seed heads when they rattle, dry them on paper for a week and write the date on the envelope before anything else.</p>
    {:else if t.kind === "article"}
      <p class:sel={w.ui.selection}>{t.selection}</p>
      <p>Most of what we build competes for a few seconds of someone’s day. A calmer approach starts from a different question: what would this do if it never needed you to come back?</p>
      <p>That means saving state without being asked, saying plainly what happened, and leaving things alone when they are done.</p>
    {:else}
      <p>{t.summary} Serves four. Ready while the rice cooks.</p>
      <p>Rinse the lentils, then simmer with onion, garlic and cumin until soft.</p>
    {/if}
  {:else if t?.kind === "remote"}
    <div class="srv">{a.server}</div>
    {#if w.sxDetect && w.active}
      <div class="sxbar" role="region" aria-label="FediTap">
        <span><strong><Mark size="1.1em" /> FediTap</strong> {followed ? "Following with FediTap" : "Follow with FediTap…"}</span>
        <button onclick={() => (w.ui.sx.popup = true)}>{followed ? "Manage…" : "Follow…"}</button>
      </div>
    {/if}
    <h1>Follow {a.name}</h1>
    <div class="prof"><Avatar name={a.name} hue={a.hue} size="3em" /><div><strong>{a.name}</strong><span>{addr(a)}</span></div></div>
    <p>You are not signed in on {a.server}. Enter your username@domain to follow from your own server:</p>
    <div class="fake">you@your.server</div>
    <div class="fakebtn">Proceed to follow</div>
  {:else if t?.kind === "profile"}
    <div class="srv">{t?.on?.[0] === "atproto" ? "bsky.app" : a.server}</div>
    <div class="prof"><Avatar name={a.name} hue={a.hue} size="4em" /><div><h1>{a.name}</h1><span>{addr(a)}</span></div></div>
    <p>{t.author?.bio}</p>
    {#each t.recent ?? [] as p}<div class="post"><p>{p.text}</p><span>{p.time}</span></div>{/each}
  {:else}
    <div class="srv">{t?.on?.[0] === "atproto" ? "bsky.app" : a.server}</div>
    <div class="post big">
      <div class="prof"><Avatar name={a.name} hue={a.hue} size="3em" /><div><strong>{a.name}</strong><span>{addr(a)}</span></div></div>
      <p>{failing ? "Server maintenance tonight, back in an hour. Thanks for your patience." : t?.text}</p>
      {#if t?.images?.length}
        <div class="imgs">{#each t.images as img}<Thumb hue={img.hue} scene={img.scene} radius="0.4em" label={img.alt} />{/each}</div>
      {/if}
      <span class="time">{failing ? "1h" : t?.time} · Public</span>
    </div>
    <p class="login">{t?.on?.[0] === "atproto" ? "Sign in to reply, like or follow." : "Log in to reply or follow from your own server."}</p>
  {/if}
</div>

<style>
  .page {
    padding: 1em 1.2em 6em;
    background: var(--web-bg);
    color: var(--label);
    font-family: "Helvetica Neue", Arial, sans-serif;
    font-size: 0.92em;
    height: 100%;
    overflow: hidden;
    box-sizing: border-box;
  }
  .site,
  .srv {
    font-size: 0.8em;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--label2);
    margin-bottom: 0.8em;
  }
  h1 {
    margin: 0 0 0.3em;
    font-size: 1.5em;
    line-height: 1.15;
  }
  .by,
  .time,
  .post span,
  .prof span {
    font-size: 0.85em;
    color: var(--label2);
  }
  .hero {
    margin: 0.8em 0;
  }
  p {
    line-height: 1.5;
    margin: 0.7em 0;
  }
  .sel {
    background: color-mix(in srgb, var(--tint) 28%, transparent);
    box-shadow: 0 0 0 0.12em color-mix(in srgb, var(--tint) 28%, transparent);
    border-radius: 0.15em;
  }
  .prof {
    display: flex;
    gap: 0.7em;
    align-items: center;
  }
  .prof div {
    display: flex;
    flex-direction: column;
  }
  .post {
    border-top: 1px solid var(--sep);
    padding: 0.6em 0;
  }
  .post.big {
    border: 1px solid var(--sep);
    border-radius: 0.8em;
    padding: 1em;
  }
  .imgs {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.3em;
    margin: 0.7em 0;
  }
  .sxbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6em;
    padding: 0.6em 0.8em;
    margin-bottom: 1em;
    border: 1px solid var(--tint);
    border-radius: 0.5em;
    background: var(--fill3);
    font-size: 0.9em;
  }
  .sxbar button {
    border: 1px solid var(--tint);
    background: var(--web-bg);
    color: var(--tint);
    border-radius: 0.4em;
    padding: 0.35em 0.8em;
    font: inherit;
    font-weight: 600;
  }
  .fake,
  .fakebtn {
    border: 1px solid var(--sep);
    border-radius: 0.4em;
    padding: 0.6em 0.8em;
    color: var(--label2);
    margin: 0.5em 0;
  }
  .fakebtn {
    background: #6364ff;
    color: #fff;
    text-align: center;
    border-color: #6364ff;
  }
  .login {
    color: var(--label2);
    font-size: 0.85em;
  }
</style>
