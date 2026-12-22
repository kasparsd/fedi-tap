<script>
  // Connect an account: a server (or full handle) with suggestions, then the system sign-in session. Used as the first
  // step of onboarding (`page`, Continue as a capped-width bottom button) and as the Add an Account sheet (Cancel leading,
  // Continue trailing and prominent).
  // SwiftUI: Form { Section { TextField("Server or handle", text:) .keyboardType(.URL) .textContentType(.URL)
  // .textInputAutocapitalization(.never) .autocorrectionDisabled() .submitLabel(.go) } Section("Suggestions") { Button … } }
  // and ASWebAuthenticationSession for the consent step. Errors name the problem and the next step, as the red first line of the section footer (SectionFooter).
  import { useWorld } from "../devices/context.js";
  import { SERVERS, UNSUPPORTED_SERVERS } from "../model/fixtures.js";
  import Button from "../kit/Button.svelte";
  import List from "../kit/List.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";
  import TextField from "../kit/TextField.svelte";

  /** @type {{ chrome?: 'page'|'sheet', onclose?: () => void, title?: string }} */
  let { chrome = "page", onclose, title = "Add an Account" } = $props();
  const w = useWorld();
  const err = $derived(w.ui.connectError);
  const q = $derived(w.ui.connectField.trim().toLowerCase().replace(/^@?[^@\s]*@/, "").replace(/^@/, ""));
  const matches = $derived(SERVERS.filter((s) => !q || s.host.includes(q)));
  /** The server being typed offers no sign-in FediTap can use: said as a footer while typing, secondary, no error. */
  const unsupported = $derived(!!q && UNSUPPORTED_SERVERS.includes(w.parseConnect(w.ui.connectField).bare));
  const hint = "Enter a server like social.example, a handle like @you@social.example or you.bsky.social, or a did:. FediTap signs you in on your account’s own page. It never sees your password.";
  const go = () => w.beginConnect(w.ui.connectField);
  const messages = {
    notfound: (/** @type {string} */ h) => `Couldn’t find a server at ${h}. Check the address, or enter your full handle, like @you@social.example or you.bsky.social.`,
    denied: () => "Sign-in was cancelled. Nothing was changed.",
    offline: () => "No internet connection. Check your connection and try again.",
  };
</script>

<div class="connect" class:page={chrome === "page"}>
  {#if chrome === "sheet"}
    <NavigationBar {title} sheet>
      {#snippet leading()}<Button variant="glass" tone="label" onclick={onclose}>Cancel</Button>{/snippet}
      {#snippet trailing()}<Button variant="glassProminent" disabled={!w.ui.connectField.trim() || unsupported} onclick={go}>Continue</Button>{/snippet}
    </NavigationBar>
  {/if}
  <List label="Connect">
    <Section error={err ? messages[err.kind](err.host) : ""} footer={unsupported ? ["Unsupported Server", "This server doesn’t offer the sign-in FediTap needs."] : hint}>
      <div class="field">
        <TextField
          plain
          id="server"
          label="Server or handle"
          placeholder="Server or handle"
          inputmode="url"
          invalid={!!err}
          
          bind:value={w.ui.connectField}
          onsubmit={go}
        />
      </div>
    </Section>
    <Section header="Suggestions">
      {#each matches as s}
        <Row title={s.host} subtitle={s.software} onclick={() => { w.ui.connectField = s.host; w.beginConnect(s.host); }} />
      {/each}
      {#if !matches.length}<Row title="No Match" subtitle="Press Continue to try “{q}”." />{/if}
    </Section>
  </List>
  {#if chrome === "page"}
    <div class="go"><Button variant="borderedProminent" size="large" disabled={!w.ui.connectField.trim() || unsupported} onclick={go}>Continue</Button></div>
  {/if}
</div>

<style>
  .connect {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
  }
  .connect.page {
    height: auto;
    flex: 1;
  }
  .field {
    padding: 0.35em 1em;
    min-height: var(--row-h);
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .go {
    display: flex;
    justify-content: center;
    padding: 0.6em var(--inset) calc(var(--safe-bottom, 0px) + 0.6em);
  }
  .go :global(.btn) {
    width: 100%;
    max-width: 24em;
  }
</style>
