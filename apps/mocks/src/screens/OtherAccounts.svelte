<script>
  // Accounts that can't act on this link (they are on another network, or have no matching post): not a card each but one
  // section after the action cards. Compact rows (a small avatar, the handle, the service), the reason once in the section
  // footer, and Post Link once as the last row, because a link can still be posted from any account. One of the four notice
  // treatments (README, "Notices"): it is about several accounts at once, so it is neither a card notice nor a footer.
  // SwiftUI: `Section("Other Accounts") { ForEach(others) { Label { Text(handle) } icon: { AvatarView(size: 28) }
  // .badge(serviceName) }; Button("Post Link", systemImage: "square.and.pencil") { … } } footer: { Text(reason) }`.
  import { useWorld } from "../devices/context.js";
  import { NETWORKS } from "../model/fixtures.js";
  import Avatar from "../kit/Avatar.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";

  /** @type {{ targetId: string, accounts: import('../model/fixtures.js').Account[], onwrite: (accountId: string) => void, flush?: boolean }} */
  let { targetId, accounts, onwrite, flush = false } = $props();
  const w = useWorld();
  const t = $derived(w.target(targetId));
  const theirs = $derived(NETWORKS[t?.on?.[0] ?? "fediverse"]);
  const reason = $derived(
    `This link is a ${theirs.post}. ${accounts.length === 1 ? "This account isn’t" : "These accounts aren’t"} on ${theirs.name}, so ${accounts.length === 1 ? "it" : "they"} can’t like, reply or follow here${t?.url ? ", but any of them can post the link" : ""}.`,
  );
</script>

<Section header="Other Accounts" footer={reason} {flush}>
  {#each accounts as a (a.id)}
    <Row title={w.full(a)} subtitle={a.serverKind}>
      {#snippet leading()}<Avatar name={a.name} hue={a.hue} size="1.9em" />{/snippet}
    </Row>
  {/each}
  {#if t?.url}<Row title="Post Link" icon="square.and.pencil" tint onclick={() => onwrite(accounts[0].id)} />{/if}
</Section>
