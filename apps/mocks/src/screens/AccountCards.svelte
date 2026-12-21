<script>
  // The action cards under the post: one per connected account, most recently used first. With one account it is still
  // shown (it says who acts) but lighter. There is no account switcher and no "do it as all accounts": a person acts as an
  // account by using its card; scrolling is cheap. The composer's From row is the only account picker, for posting.
  // SwiftUI: `ForEach(accounts.sortedByLastUse) { AccountCard($0, target:) }` inside the `List`/`ScrollView` with a `Section`
  // per account (`.listSectionSpacing(.compact)`), each card running its own `.task(id:)`.
  // Risk: opening the card asks every connected account's own server about the link at once. Only your own servers, and
  // only when you open the card; passive page detection (F16) never does.
  import { useWorld } from "../devices/context.js";
  import AccountCard from "./AccountCard.svelte";

  /** @type {{ targetId: string, where: 'ext'|'app', onreply: (accountId: string) => void, onwrite: (accountId: string) => void }} */
  let { targetId, where, onreply, onwrite } = $props();
  const w = useWorld();
  const list = $derived(w.cardAccounts);
</script>

<div class="cards" role="group" aria-label="Actions by account">
  {#each list as a (a.id)}
    <AccountCard account={a} {targetId} {where} single={list.length === 1} {onreply} {onwrite} />
  {/each}
</div>

<style>
  .cards {
    display: flex;
    flex-direction: column;
    gap: 0.7em;
  }
</style>
