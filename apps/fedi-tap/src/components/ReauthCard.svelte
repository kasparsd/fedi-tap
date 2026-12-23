<script>
  // An account whose connection ended: the standard error card with its own Reconnect, in place of its
  // actions (or above the link field when it has none).
  import { app, isBusy, openAccountsSheet, reauthenticate } from "../state.svelte.js";
  import BusyLabel from "./BusyLabel.svelte";

  let { account } = $props();
  const key = $derived(`reauth:${account.actor}`);
</script>

<fieldset data-reauth={account.actor} class="problem" disabled={app.busy}>
  <legend>Connection expired</legend>
  <p role="alert">
    <strong>Connection expired</strong> <span>Reconnect as @{account.handle}.</span>
  </p>
  <button
    type="button"
    class="primary"
    data-action="reconnect"
    aria-busy={isBusy(key) ? "true" : undefined}
    onclick={() => reauthenticate(account.actor)}
  >
    <BusyLabel {key} idle="Reconnect" busy="Looking up…" />
  </button>
  {#if app.reauth}
    <button type="button" data-action="use-another" onclick={() => openAccountsSheet()}>Use another account</button>
  {/if}
</fieldset>
