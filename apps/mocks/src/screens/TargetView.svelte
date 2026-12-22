<script>
  // What a shared link shows once loaded: the post (or profile) first, then one action card per connected account, each
  // resolving the link through its own server. The post shows as soon as the public fetch or any account's lookup
  // succeeds; cards load, fail and reconnect independently. Used by the Share extension and by the app's Open tab.
  // Notices by scope: how the link was found is a SectionFooter under the post card; each account's own trouble is a
  // CardNotice in its card; accounts that can't act on this link are one "Other Accounts" section; nothing to show at all
  // is a ContentUnavailableView (Problem). Everything is separated by the one --section-gap.
  import { useWorld } from "../devices/context.js";
  import Progress from "../kit/Progress.svelte";
  import SectionFooter from "../kit/SectionFooter.svelte";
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
    <div class="stack"><ProfileCard target={t} {cards} />{#if !loading && !problem}<StatusLine />{/if}</div>
  {:else}
    <div class="stack">
      {#if known && t.page}
        <div>
          <div class="linkbox"><LinkCard target={t} /></div>
          <SectionFooter lines={[`This page names ${w.pageNames(t.id)}. Each account acts on its own.`]} />
        </div>
      {:else if known}
        <div>
          <PostCard target={t} />
          <SectionFooter lines={w.sourceLine(t.id) ? [`${w.sourceLine(t.id)}.`] : []} />
        </div>
      {:else if states.includes("loading")}
        <div class="loading"><Progress label="Loading post…" /></div>
      {/if}
      {@render cards()}
      {#if !loading && !problem}<StatusLine />{/if}
    </div>
  {/if}
{:else if t}
  <div class="stack"><div class="linkbox"><LinkCard target={t} /></div><StatusLine /></div>
{:else}
  <StatusLine />
{/if}

<style>
  .loading {
    display: grid;
    place-items: center;
    padding: 3em 0 2em;
  }
  .stack {
    display: flex;
    flex-direction: column;
    gap: var(--section-gap);
  }
  .linkbox {
    margin: 0 var(--inset);
    background: var(--cell);
    border-radius: var(--radius-card);
  }
</style>
