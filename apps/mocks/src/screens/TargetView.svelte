<script>
  // What a shared link shows once loaded: the post (or profile) first, then the actions, then the status line.
  // Used by the Share extension and by the app's Open tab, so both look and behave the same.
  import { useWorld } from "../devices/context.js";
  import Progress from "../kit/Progress.svelte";
  import ActionRow from "./ActionRow.svelte";
  import LinkCard from "./LinkCard.svelte";
  import PostCard from "./PostCard.svelte";
  import ProfileCard from "./ProfileCard.svelte";
  import Problem from "./Problem.svelte";
  import StatusLine from "./StatusLine.svelte";

  /** @type {{ targetId: string, where: 'ext'|'app', onreply: () => void, onwrite: () => void, loading?: boolean, problem?: any }} */
  let { targetId, where, onreply, onwrite, loading = false, problem = null } = $props();
  const w = useWorld();
  const t = $derived(w.target(targetId));
</script>

{#if loading}
  <div class="loading"><Progress label="Loading post…" /></div>
{:else if problem}
  <Problem kind={problem.kind} {where} {onwrite} />
{:else if t?.kind === "post"}
  <PostCard target={t} />
  <div class="gap"></div>
  <ActionRow targetId={t.id} {onreply} />
{:else if t?.kind === "profile"}
  <ProfileCard target={t} onmention={onreply} />
{:else if t}
  <div class="linkbox"><LinkCard target={t} /></div>
{/if}
{#if !loading && !problem}<StatusLine />{/if}

<style>
  .loading {
    display: grid;
    place-items: center;
    padding: 4em 0;
  }
  .gap {
    height: 0.9em;
  }
  .linkbox {
    margin: 0 var(--inset);
    background: var(--cell);
    border-radius: var(--radius-card);
  }
</style>
