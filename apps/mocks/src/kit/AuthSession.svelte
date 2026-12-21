<script>
  // SwiftUI: ASWebAuthenticationSession via @Environment(\.webAuthenticationSession) → authenticate(using:callbackURLScheme:).
  // The system first asks permission with an alert, then shows the server's own page in a browser sheet that
  // shares Safari's cookies (prefersEphemeralWebBrowserSession = false). This component is only the system chrome
  // plus a made-up server consent page; FediTap draws none of it in the real app.
  import Alert from "./Alert.svelte";
  import Button from "./Button.svelte";
  import Icon from "./Icon.svelte";
  import Progress from "./Progress.svelte";
  import Sheet from "./Sheet.svelte";

  /** @type {{ stage: 'alert'|'browser'|'finishing', host: string, acct: string, service?: string, consent: { accent: string, items: string[], fine: string }, onContinue: () => void, onCancel: () => void, onApprove: () => void }} */
  let { stage, host, acct, service = "Mastodon", consent, onContinue, onCancel, onApprove } = $props();
</script>

{#if stage === "alert"}
  <Alert
    title="“FediTap” Wants to Use “{host}” to Sign In"
    message="This allows the app and website to share information about you."
    actions={[
      { label: "Cancel", role: "cancel", onclick: onCancel },
      { label: "Continue", preferred: true, onclick: onContinue },
    ]}
    onclose={onCancel}
  />
{:else}
  <Sheet detent="large" label="Sign in to {host}" onclose={onCancel}>
    <div class="browser">
      <header class="bar">
        <Button variant="glass" size="small" tone="label" onclick={onCancel}>Cancel</Button>
        <span class="addr"><Icon name="lock" size="0.8em" /> {host}</span>
        <span class="aa" aria-hidden="true">aA</span>
      </header>
      <main class="page">
        <div class="site"><span class="logo" style:background="linear-gradient(145deg, {consent.accent}, color-mix(in srgb, {consent.accent} 70%, #000))"></span><strong>{service === "Mastodon" ? host : service}</strong>{#if service !== "Mastodon"}<span class="host">{host}</span>{/if}</div>
        {#if stage === "finishing"}
          <div class="wait"><Progress label="Connecting…" /></div>
        {:else}
          <h2>Authorize FediTap</h2>
          <p class="who">Signed in as <strong>{acct}</strong> <button class="link" tabindex="-1">Not you?</button></p>
          <p><strong>FediTap</strong> would like permission to:</p>
          <ul>
            {#each consent.items as item}<li>{item}</li>{/each}
          </ul>
          <div class="btns">
            <button class="deny" onclick={onCancel}>Deny</button>
            <button class="ok" style:background={consent.accent} style:border-color={consent.accent} onclick={onApprove}>Authorize</button>
          </div>
          <p class="fine">{consent.fine}</p>
        {/if}
      </main>
    </div>
  </Sheet>
{/if}

<style>
  .browser {
    display: flex;
    flex-direction: column;
    height: 100%;
    background: var(--web-bg);
    color: var(--label);
  }
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6em;
    padding: 0.9em 0.9em 0.6em;
    background: var(--sheet);
  }
  .addr {
    flex: 1;
    text-align: center;
    font-size: 0.85em;
    color: var(--label2);
  }
  .aa {
    font-size: 0.8em;
    color: var(--label2);
    width: 4.3em;
    text-align: right;
  }
  .page {
    flex: 1;
    padding: 1.2em 1.4em;
    overflow: auto;
    font-family: "Helvetica Neue", Arial, sans-serif;
  }
  .site {
    display: flex;
    align-items: center;
    gap: 0.6em;
    margin-bottom: 1.4em;
    font-size: 0.95em;
  }
  .logo {
    width: 1.6em;
    height: 1.6em;
    border-radius: 0.4em;
  }
  h2 {
    margin: 0 0 0.3em;
    font-size: 1.4em;
  }
  p {
    margin: 0.5em 0;
    font-size: 0.92em;
  }
  .who {
    color: var(--label2);
  }
  .link {
    border: 0;
    background: none;
    color: var(--tint);
    font: inherit;
    padding: 0;
  }
  ul {
    margin: 0.4em 0 1.2em;
    padding-left: 1.2em;
    font-size: 0.92em;
    display: flex;
    flex-direction: column;
    gap: 0.35em;
  }
  .btns {
    display: flex;
    gap: 0.6em;
  }
  .btns button {
    flex: 1;
    min-height: 2.8em;
    border-radius: 0.55em;
    font: inherit;
    font-weight: 600;
    border: 1px solid var(--sep);
    background: var(--fill2);
  }
  .btns .ok {
    color: #fff;
  }
  .host {
    color: var(--label2);
    font-size: 0.85em;
  }
  .fine {
    color: var(--label2);
    font-size: 0.78em;
  }
  .wait {
    display: grid;
    place-items: center;
    padding: 4em 0;
  }
</style>
