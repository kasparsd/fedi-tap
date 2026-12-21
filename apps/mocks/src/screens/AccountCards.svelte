<script>
  // The action cards under the post: one per connected account that can act on this link, most recently used first. With one
  // account it is still shown (it says who acts) but lighter. There is no account switcher and no "do it as all accounts": a
  // person acts as an account by using its card; scrolling is cheap. The composer's From row is the only account picker, for
  // posting. Accounts that can't act on this link (another network) are not cards: one "Other Accounts" section follows.
  // SwiftUI: `ForEach(accounts.sortedByLastUse) { AccountCard($0, target:) }` inside the `List`/`ScrollView` with a `Section`
  // per account (`.listSectionSpacing(.compact)`), each card running its own `.task(id:)`, then OtherAccounts.
  // Risk: opening the card asks every connected account's own server about the link at once. Only your own servers, and
  // only when you open the card; passive page detection (F16) never does.
  import { useWorld } from "../devices/context.js";
  import AccountCard from "./AccountCard.svelte";
  import OtherAccounts from "./OtherAccounts.svelte";

  /** @type {{ targetId: string, where: 'ext'|'app', onreply: (accountId: string) => void, onwrite: (accountId: string) => void }} */
  let { targetId, where, onreply, onwrite } = $props();
  const w = useWorld();
  const list = $derived(w.cardAccounts);
  const cards = $derived(list.filter((a) => w.cardState(a.id) !== "unavailable"));
  const others = $derived(list.filter((a) => w.cardState(a.id) === "unavailable"));
</script>

<div class="cards" role="group" aria-label="Actions by account">
  {#each cards as a (a.id)}
    <AccountCard account={a} {targetId} {where} single={list.length === 1} {onreply} />
  {/each}
  {#if others.length}<OtherAccounts {targetId} accounts={others} {onwrite} flush />{/if}
</div>

<style>
  .cards {
    display: flex;
    flex-direction: column;
    gap: var(--section-gap);
  }
</style>
