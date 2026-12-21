<script>
  // Accounts: the iCloud list (handle, server, avatar) with this device's sign-in state. Switch, add, remove,
  // and "Connect on this iPad" for accounts that arrived from iCloud. Tokens never sync; the list does.
  // SwiftUI: List { Section("On this iPhone") { … } Section("From iCloud") { … } } with swipe actions and a
  // .confirmationDialog for removal; Add is a toolbar button presenting Connect in a sheet.
  import { useWorld } from "../devices/context.js";
  import Alert from "../kit/Alert.svelte";
  import Avatar from "../kit/Avatar.svelte";
  import Button from "../kit/Button.svelte";
  import Icon from "../kit/Icon.svelte";
  import List from "../kit/List.svelte";
  import Menu from "../kit/Menu.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";

  /** @type {{ pane?: boolean }} */
  let { pane = false } = $props();
  const w = useWorld();
  const remove = $derived(w.ui.app.removeId ? w.account(w.ui.app.removeId) : null);
  /** @param {import('../model/fixtures.js').Account} a */
  const kind = (a) => `${a.software}${a.api === "mastodon" ? "" : " · no Bookmark"}`;
</script>

<div class="acc">
  {#if !pane}
    <NavigationBar title="Accounts" large>
      {#snippet trailing()}
        <Button variant="glass" tone="label" iconOnly icon="plus" label="Add account" onclick={() => (w.ui.app.sheet = "connect")} />
      {/snippet}
    </NavigationBar>
  {/if}
  <List label="Accounts">
    <Section header="On this {w.deviceName}" footer={w.here.length > 1 ? "The current account is used for one-tap actions. Press and hold an action to use another." : ""}>
      {#each w.here as a}
        {@const ended = w.ended.includes(a.id)}
        <Row title={a.name} subtitle="{w.full(a)} · {kind(a)}" onclick={() => w.switchAccount(a.id)} selected={a.id === w.active?.id && !ended}>
          {#snippet leading()}<Avatar name={a.name} hue={a.hue} size="2.5em" />{/snippet}
          {#snippet trailing()}
            {#if ended}<Button variant="bordered" size="small" onclick={() => w.beginConnect(a.server, a.id)}>Reconnect</Button>{/if}
            <Menu label="{a.name} options" items={[
              { label: "Sign out on this " + w.deviceName, icon: "lock", onselect: () => (w.connected[w.device] = w.connected[w.device].filter((x) => x !== a.id)) },
              { divider: true },
              { label: "Remove account…", icon: "trash", destructive: true, onselect: () => { w.ui.app.removeId = a.id; w.ui.app.sheet = "confirmRemove"; } },
            ]}>
              {#snippet trigger({ toggle })}<Button variant="plain" size="small" iconOnly icon="ellipsis" label="{a.name} options" onclick={toggle} />{/snippet}
            </Menu>
          {/snippet}
        </Row>
        {#if ended}<Row title="Session ended" subtitle="Reconnect to use {w.full(a)} on this {w.deviceName}." icon="exclamationmark.triangle" />{/if}
      {/each}
      {#if !w.here.length}<Row title="No accounts on this {w.deviceName}" subtitle="Add one, or connect one from iCloud below." />{/if}
    </Section>

    {#if w.sync && w.elsewhere.length}
      <Section header="From iCloud" footer="Your account list syncs through iCloud. Sign-in stays on each device, so connect each account here once.">
        {#each w.elsewhere as a}
          <Row title={a.name} subtitle={w.full(a)}>
            {#snippet leading()}<Avatar name={a.name} hue={a.hue} size="2.5em" />{/snippet}
            {#snippet trailing()}<Button variant="bordered" size="small" onclick={() => w.beginConnect(a.server, a.id)}>Connect on this {w.deviceName}</Button>{/snippet}
          </Row>
        {/each}
      </Section>
    {/if}
    <Section>
      <Row icon="plus" title="Add account" tint onclick={() => (w.ui.app.sheet = "connect")} />
    </Section>
  </List>

  {#if w.ui.app.sheet === "confirmRemove" && remove}
    <Alert
      style="dialog"
      title="Remove {w.full(remove)}?"
      message="This removes the account from all your devices. Posts you made stay on the server."
      actions={[
        { label: "Remove account", role: "destructive", onclick: () => w.removeAccount(remove.id) },
        { label: "Cancel", role: "cancel", onclick: () => { w.ui.app.sheet = null; } },
      ]}
      onclose={() => (w.ui.app.sheet = null)}
    />
  {/if}
</div>

<style>
  .acc {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    position: relative;
  }
  .acc :global(.list) {
    --list-bottom: 6em;
  }
</style>
