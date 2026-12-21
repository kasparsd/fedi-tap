<script>
  // Connect an account: a server (or full handle) with suggestions, then the system sign-in session.
  // SwiftUI: Form { TextField("Server or handle") ; Section("Suggestions") { ForEach … Button } } and
  // ASWebAuthenticationSession for the consent step. Errors name the problem and the next step.
  import { useWorld } from "../devices/context.js";
  import { SERVERS } from "../model/fixtures.js";
  import Button from "../kit/Button.svelte";
  import Icon from "../kit/Icon.svelte";
  import List from "../kit/List.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";
  import TextField from "../kit/TextField.svelte";

  /** @type {{ chrome?: 'page'|'sheet', onclose?: () => void, title?: string }} */
  let { chrome = "page", onclose, title = "Connect an account" } = $props();
  const w = useWorld();
  const err = $derived(w.ui.connectError);
  const q = $derived(w.ui.connectField.trim().toLowerCase().replace(/^@?[^@\s]*@/, ""));
  const matches = $derived(SERVERS.filter((s) => !q || s.host.includes(q)));
  const messages = {
    notfound: (/** @type {string} */ h) => `Couldn’t find a server at ${h}. Check the address, or enter your full handle, like @you@social.example.`,
    unsupported: (/** @type {string} */ h) => `${h} isn’t supported yet. It doesn’t offer the client API FediTap needs (ActivityPub client API or Mastodon API).`,
    denied: () => "Sign-in was cancelled. Nothing was changed.",
    offline: () => "You’re offline. Connect to the internet and try again.",
  };
</script>

<div class="connect">
  <NavigationBar {title} sheet={chrome === "sheet"} large={chrome === "page"}>
    {#snippet leading()}{#if chrome === "sheet"}<Button variant="glass" tone="label" onclick={onclose}>Cancel</Button>{/if}{/snippet}
  </NavigationBar>
  <List label="Connect">
    <Section footer="FediTap signs you in on your server’s own page. It never sees your password.">
      <div class="field">
        <TextField
          id="server"
          label="Server or handle"
          hideLabel={false}
          placeholder="social.example or @you@social.example"
          inputmode="url"
          invalid={!!err}
          describedby={err ? "connect-err" : undefined}
          bind:value={w.ui.connectField}
          onsubmit={() => w.beginConnect(w.ui.connectField)}
        />
        {#if err}
          <p id="connect-err" class="err" role="alert"><Icon name="exclamationmark.triangle" /> {messages[err.kind](err.host)}</p>
        {/if}
      </div>
    </Section>
    <div class="go">
      <Button full variant="glassProminent" size="large" disabled={!w.ui.connectField.trim()} onclick={() => w.beginConnect(w.ui.connectField)}>Continue</Button>
    </div>
    <Section header="Suggestions">
      {#each matches as s}
        <Row title={s.host} subtitle={s.software} chevron onclick={() => { w.ui.connectField = s.host; w.beginConnect(s.host); }} />
      {/each}
      {#if !matches.length}<Row title="No match" subtitle="Press Continue to try “{q}”." />{/if}
    </Section>
  </List>
</div>

<style>
  .connect {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
  }
  :global([data-idiom="mac"]) .connect :global(.nav) {
    width: 100%;
    max-width: 46em;
    margin: 0 auto;
    box-sizing: border-box;
  }
  .field {
    padding: 0.8em 1em;
  }
  .err {
    margin: 0.6em 0 0;
    font-size: 0.88em;
    color: var(--red);
  }
  .go {
    padding: 0 var(--inset) 1.6em;
  }
</style>
