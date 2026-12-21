<script>
  // What a shared link shows once loaded: the post (or profile) first, then one action card per connected account, each
  // resolving the link through its own server. The post shows as soon as the public fetch or any account's lookup
  // succeeds; cards load, fail and reconnect independently. Used by the Share extension and by the app's Open tab.
  import { useWorld } from "../devices/context.js";
  import Icon from "../kit/Icon.svelte";
  import Progress from "../kit/Progress.svelte";
  import AccountCards from "./AccountCards.svelte";
  import LinkCard from "./LinkCard.svelte";
  import PostCard from "./PostCard.svelte";
  import ProfileCard from "./ProfileCard.svelte";
  import Problem from "./Problem.svelte";
  import StatusLine from "./StatusLine.svelte";

  /** @type {{ targetId: string, where: 'ext'|'app', onreply: (accountId: string) => void, onwrite: () => void, loading?: boolean, problem?: any }} */
  let { targetId, where, onreply, onwrite, loading = false, problem = null } = $props();
  const w = useWorld();
  const t = $derived(w.target(targetId));
  const states = $derived(w.cardAccounts.map((a) => w.cardState(a.id)));
  /** The post can be shown: the page itself carried it, or an account's server returned it. */
  const known = $derived(t?.resolution === "found-on-page" || t?.resolution === "from-link" || states.includes("ok"));
</script>

{#if loading}
  <div class="loading"><Progress label="Loading post…" /></div>
{:else if problem}
  <Problem kind={problem.kind} {where} {onwrite} />
{:else if t?.kind === "post" || t?.kind === "profile"}
  {#snippet cards()}
    <AccountCards targetId={t.id} {where} {onreply} onwrite={(id) => w.openWrite(where, id)} />
  {/snippet}
  {#if known && t.kind === "profile"}
    <ProfileCard target={t} {cards} />
  {:else}
    {#if known && t.page}
      <div class="linkbox">
        <LinkCard target={t} />
        <p class="names"><Icon name="checkmark.seal" size="0.95em" /> This page names {w.pageNames(t.id)}.</p>
      </div>
      <div class="gap"></div>
    {:else if known}
      <PostCard target={t} />
      <div class="gap"></div>
    {:else if states.includes("loading")}
      <div class="loading"><Progress label="Loading post…" /></div>
    {/if}
    {@render cards()}
  {/if}
{:else if t}
  <div class="linkbox"><LinkCard target={t} /></div>
{/if}
{#if !loading && !problem}<StatusLine />{/if}

<style>
  .loading {
    display: grid;
    place-items: center;
    padding: 3em 0 2em;
  }
  .gap {
    height: 0.9em;
  }
  .names {
    margin: 0;
    padding: 0 1em 0.9em 4.2em;
    font-size: 0.82em;
    color: var(--label2);
  }
  .linkbox {
    margin: 0 var(--inset);
    background: var(--cell);
    border-radius: var(--radius-card);
  }
</style>
