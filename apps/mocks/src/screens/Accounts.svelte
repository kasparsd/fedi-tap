<script>
  // Accounts: the iCloud list (name, handle, avatar) with this device's sign-in state, inside Settings. A row opens the
  // account's page; add is the toolbar plus (one control). Accounts that arrived from iCloud say "Connect". Tokens never
  // sync; the list does. On the Mac it is the Accounts pane of the Settings window: the list on the left (+ and − below it),
  // the selected account's page on the right, as in Mail's Accounts settings.
  // SwiftUI: List { Section("On This iPhone") { ForEach { NavigationLink } } Section("From iCloud") { … } } with a toolbar plus
  // presenting Connect in a sheet and swipe actions on the rows; Mac: HSplitView / NavigationSplitView in a Settings tab.
  import { useWorld } from "../devices/context.js";
  import Alert from "../kit/Alert.svelte";
  import Avatar from "../kit/Avatar.svelte";
  import Button from "../kit/Button.svelte";
  import Icon from "../kit/Icon.svelte";
  import List from "../kit/List.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";
  import AccountDetail from "./AccountDetail.svelte";

  /** @type {{ pane?: boolean }} */
  let { pane = false } = $props();
  const w = useWorld();
  const remove = $derived(w.ui.app.removeId ? w.account(w.ui.app.removeId) : null);
  const selected = $derived(w.ui.app.accountId ?? w.here[0]?.id ?? w.accounts[0]?.id ?? "");
  /** @param {string} id */
  const openAccount = (id) => {
    w.ui.app.accountId = id;
    if (!pane) w.ui.app.route = "account";
  };
</script>

{#snippet rows()}
  <Section header="On This {w.deviceName}">
    {#each w.here as a}
      {@const ended = w.ended.includes(a.id)}
      <Row title={a.name} subtitle={ended ? "Session ended" : w.full(a)} chevron={!pane} selected={pane && a.id === selected} onclick={() => openAccount(a.id)}>
        {#snippet leading()}<Avatar name={a.name} hue={a.hue} size="2.5em" badge={ended ? "!" : ""} />{/snippet}
      </Row>
    {/each}
    {#if !w.here.length}<Row title="No Accounts on This {w.deviceName}" subtitle="Add one, or connect one from iCloud below." />{/if}
  </Section>
  {#if w.sync && w.elsewhere.length}
    <Section header="From iCloud" footer="Your account list syncs through iCloud. Sign-in stays on each device.">
      {#each w.elsewhere as a}
        <Row title={a.name} subtitle={w.full(a)} onclick={() => (pane ? openAccount(a.id) : w.beginConnect(w.connectInput(a), a.id))}>
          {#snippet leading()}<Avatar name={a.name} hue={a.hue} size="2.5em" />{/snippet}
          {#snippet trailing()}<span class="connect">Connect</span>{/snippet}
        </Row>
      {/each}
    </Section>
  {/if}
{/snippet}

<div class="acc" class:pane>
  {#if !pane}
    <NavigationBar title="Accounts" onback={() => (w.ui.app.route = null)}>
      {#snippet trailing()}
        <Button variant="glass" tone="label" iconOnly icon="plus" label="Add Account" onclick={() => (w.ui.app.sheet = "connect")} />
      {/snippet}
    </NavigationBar>
    <List label="Accounts">{@render rows()}</List>
  {:else}
    <div class="cols">
      <div class="left">
        <List label="Accounts">{@render rows()}</List>
        <div class="plusminus">
          <Button variant="plain" tone="label" iconOnly icon="plus" label="Add Account…" onclick={() => (w.ui.app.sheet = "connect")} />
          <Button variant="plain" tone="label" iconOnly icon="xmark" label="Remove Account…" disabled={!selected} onclick={() => { w.ui.app.removeId = selected; w.ui.app.sheet = "confirmRemove"; }} />
        </div>
      </div>
      <div class="right"><AccountDetail pane /></div>
    </div>
  {/if}

  {#if w.ui.app.sheet === "confirmRemove" && remove}
    <Alert
      style="dialog"
      title="Remove {w.full(remove)}?"
      message="This removes the account from all your devices. Posts you made stay on the server."
      actions={[
        { label: "Remove Account", role: "destructive", onclick: () => w.removeAccount(remove.id) },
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
  .cols {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .left {
    width: 17em;
    flex: none;
    display: flex;
    flex-direction: column;
    border-right: 0.5px solid var(--sep);
    min-height: 0;
  }
  .left :global(.list) {
    --list-bottom: 1em;
  }
  .right {
    flex: 1;
    min-width: 0;
  }
  .plusminus {
    display: flex;
    gap: 0.2em;
    padding: 0.3em 0.5em;
    border-top: 0.5px solid var(--sep);
    background: var(--bg-grouped);
  }
  .connect {
    color: var(--tint);
  }
</style>
