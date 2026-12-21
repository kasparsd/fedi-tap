<script>
  // The mark at the start, on every screen, and Settings at the end once an account is connected. Settings
  // opens the dialog where accounts are added and removed; nothing there switches accounts, because every
  // account's actions are under the post.
  import { app, openAccountsSheet } from "../state.svelte.js";

  const waiting = $derived(app.accounts.some((account) => account.needsReauth));
</script>

<header class="row">
  <a href="./" aria-label="FediTap"><abbr title="fedi">⁂</abbr>tap</a>
  {#if app.accounts.length}
    <button
      type="button"
      id="account-settings"
      class="settings"
      aria-label="Settings{waiting ? ', an account needs reconnecting' : ''}"
      aria-haspopup="dialog"
      aria-disabled={app.busy ? "true" : undefined}
      onclick={() => openAccountsSheet()}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
      </svg>
      {#if waiting}<span class="badge" aria-hidden="true">!</span>{/if}
    </button>
  {/if}
</header>
