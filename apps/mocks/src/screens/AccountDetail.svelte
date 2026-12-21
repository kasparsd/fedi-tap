<script>
  // One account: its details, whether it is the one for one-tap actions, reconnect when the session ended, sign out on this
  // device, and the destructive Remove Account… at the bottom (with a confirmation dialog). The same screen is the right
  // half of the Mac's Accounts pane.
  // SwiftUI: Form { Section { LabeledContent … } Section { Toggle("Use for One-Tap Actions") } Section { Button("Sign Out on This iPhone",
  // role: .destructive) } Section(footer:) { Button("Remove Account…", role: .destructive) } }; also .swipeActions and .contextMenu
  // on the list row with the same two actions.
  import { useWorld } from "../devices/context.js";
  import Avatar from "../kit/Avatar.svelte";
  import List from "../kit/List.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";
  import Toggle from "../kit/Toggle.svelte";

  /** @type {{ pane?: boolean }} */
  let { pane = false } = $props();
  const w = useWorld();
  const a = $derived(w.account(w.ui.app.accountId ?? "") ?? w.here[0] ?? null);
  const ended = $derived(a ? w.ended.includes(a.id) : false);
  const here = $derived(a ? w.connected[w.device].includes(a.id) : false);
</script>

<div class="det">
  {#if !pane}<NavigationBar title={a?.name ?? "Account"} onback={() => { w.ui.app.route = "accounts"; w.ui.app.accountId = null; }} />{/if}
  {#if a}
    <List label="Account">
      <div class="hero">
        <Avatar name={a.name} hue={a.hue} size="4.4em" />
        <strong>{a.name}</strong>
        <span>{w.full(a)}</span>
      </div>
      <Section footer={a.caps.actions.includes("bookmark") ? "" : "This server has no Bookmark."}>
        <Row title="Server" value={a.server} />
        <Row title="Software" value={a.serverKind} />
      </Section>
      {#if ended}
        <Section footer="Reconnect to use {w.full(a)} on this {w.deviceName}. What you started is kept.">
          <Row title="Reconnect…" icon="exclamationmark.triangle" tint onclick={() => w.beginConnect(a.server, a.id)} />
        </Section>
      {:else if here}
        <Section footer="One-tap actions and replies use the current account. Press and hold an action to use another.">
          <Row title="Use for One-Tap Actions">
            {#snippet trailing()}<Toggle label="Use for One-Tap Actions" checked={a.id === w.active?.id} onchange={(v) => { if (v) w.switchAccount(a.id); }} />{/snippet}
          </Row>
        </Section>
      {:else}
        <Section footer="Your account list syncs through iCloud. Sign-in stays on each device.">
          <Row title="Connect on This {w.deviceName}…" tint onclick={() => w.beginConnect(a.server, a.id)} />
        </Section>
      {/if}
      {#if here}
        <Section>
          <Row title="Sign Out on This {w.deviceName}" destructive onclick={() => (w.connected[w.device] = w.connected[w.device].filter((x) => x !== a.id))} />
        </Section>
      {/if}
      <Section footer="This removes the account from all your devices. Posts you made stay on the server.">
        <Row title="Remove Account…" destructive onclick={() => { w.ui.app.removeId = a.id; w.ui.app.sheet = "confirmRemove"; }} />
      </Section>
    </List>
  {/if}
</div>

<style>
  .det {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
  }
  .det :global(.list) {
    --list-bottom: 6em;
  }
  .hero {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25em;
    padding: 0.4em var(--inset) 1.2em;
  }
  .hero span {
    color: var(--label2);
    font-size: var(--t-subhead, 0.88em);
    overflow-wrap: anywhere;
  }
</style>
