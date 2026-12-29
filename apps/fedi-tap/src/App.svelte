<script>
  import { httpsUrl } from "./lib/url.js";
  import { initials } from "./lib/accounts.js";
  import { app, start } from "./state.svelte.js";
  import AboutFooter from "./components/AboutFooter.svelte";
  import AccountsSheet from "./components/AccountsSheet.svelte";
  import PeopleSheet from "./components/PeopleSheet.svelte";
  import ActionsPlaceholder from "./components/ActionsPlaceholder.svelte";
  import AccountActions from "./components/AccountActions.svelte";
  import Composer from "./components/Composer.svelte";
  import Header from "./components/Header.svelte";
  import LookupForm from "./components/LookupForm.svelte";
  import Messages from "./components/Messages.svelte";
  import Notices from "./components/Notices.svelte";
  import Outbox from "./components/Outbox.svelte";
  import PreviewActions from "./components/PreviewActions.svelte";
  import ProtocolLinksCard from "./components/ProtocolLinksCard.svelte";
  import ReauthCard from "./components/ReauthCard.svelte";
  import ShareIcon from "./components/ShareIcon.svelte";
  import ShortcutCard from "./components/ShortcutCard.svelte";
  import SignInForm from "./components/SignInForm.svelte";
  import Tabs from "./components/Tabs.svelte";
  import TargetCard from "./components/TargetCard.svelte";
  import Unsupported from "./components/Unsupported.svelte";
  import Traces from "./components/Traces.svelte";

  // Reads the accounts and the address before the first paint, then finishes any sign-in in flight.
  void start();

  const usable = $derived(app.view === "ready" || app.view === "loaded");
  // The last link that finished loading, kept while the next one loads so nothing below it moves.
  const traced = $derived(httpsUrl(app.looked.trim())?.href ?? "");
  const openingHost = $derived(httpsUrl(app.targetValue.trim())?.hostname ?? "");
  let aboutFooter = $state();
  const letters = $derived(initials(app.accounts.map((account) => account.handle)));
  // An account that has to connect again has its card in its own row under a post, else above the link field.
  const reconnecting = $derived(app.accounts.filter((account) => account.needsReauth));

  // The tab title names the screen, so history and assistive technology can tell them apart.
  $effect(() => {
    document.title = `${app.title} – ⁂tap`;
  });
</script>

<main data-view={app.view}>
  <Header />
  <!-- Signed in or out, the form's own label is the visible title. -->
  <h1 id="title" class={usable || app.view === "signed-out" ? "sr" : undefined}>{app.title}</h1>
  {#if !app.accountsOpen}<Notices />{/if}

  {#if app.view === "signed-out"}
    <p>
      Like, repost, reply, bookmark, follow and post on the Fediverse and Bluesky using the default
      <span class="symbol"><ShareIcon /> Share</span> card of your device.
    </p>
    <LookupForm />
    {#if app.preview}
      <section id="preview">
        <h2 class="sr">Shared link</h2>
        {#if app.preview.notice}<p id="target-notice" class="notice" role="status">{app.preview.notice}</p>{/if}
        <div class="card"><TargetCard object={app.preview} preview={!app.preview.viewOnly} /></div>
        {#if !app.preview.viewOnly}<PreviewActions object={app.preview} />{/if}
      </section>
    {:else if app.targetValue && app.targetValue === app.previewFor}
      <section id="pending-card">
        <h2>Shared link</h2>
        <p id="pending-link" class="quiet">{app.targetValue}</p>
      </section>
    {/if}
    <SignInForm />
    <p class="quiet">
      Your account details are saved only in this browser. Works with any ActivityPub API server
      (including the ActivityPub plugin for WordPress), Mastodon, Bluesky, and other compatible servers.
      <a href="#how-it-works" onclick={() => aboutFooter?.showDetails()}>Learn more</a>
    </p>
  {:else if app.view === "unsupported"}
    <Unsupported />
  {/if}

  {#if usable}<Tabs />{/if}
  {#if reconnecting.length && app.view !== "unsupported"}
    {#if app.view !== "loaded"}
      {#each reconnecting as account (account.actor)}<ReauthCard {account} />{/each}
    {/if}
    <Messages section="reauth" />
  {/if}

  {#if usable}
    <!-- React: the link field belongs here, because React is the tab that takes a reference. -->
    <div role="tabpanel" id="panel-react" aria-labelledby="tab-react" hidden={app.tab !== "react"}>
      <LookupForm />
      {#if app.preview}
        <section id="preview">
          <h2 class="sr">Shared link</h2>
          <p id="target-notice" class="notice" role="status">{app.preview.notice}</p>
          <div class="card"><TargetCard object={app.preview} /></div>
        </section>
      {/if}
      <!-- What is on screen waits, dimmed and not clickable, while another link opens. -->
      {#if app.view === "loaded"}
        <section
          id="post"
          inert={app.opening || app.stale}
          aria-busy={app.opening ? "true" : undefined}
          data-loading={(app.opening && app.showProgress) || app.stale ? "" : undefined}
        >
          {#if app.resolved.notice}<p id="target-notice" class="notice" role="status">{app.resolved.notice}</p>{/if}
          <div class="card">
            <TargetCard object={app.resolved} />
          </div>
          <!-- One row of actions for each account: every account read the link itself. -->
          {#each app.accounts as account, index (account.actor)}
            {#if app.lanes[account.actor] || account.needsReauth}
              <AccountActions {account} letters={letters[index]} />
            {/if}
          {/each}
          {#if app.resolved.outbox}{#key app.resolved.id}<Outbox />{/key}{/if}
        </section>
      {:else if app.opening && app.showProgress}
        <div class="card"><TargetCard host={openingHost} /></div>
        <ActionsPlaceholder />
      {/if}
      <Messages section="actions" />
    </div>
    <!-- Post: a new post, with no reference. -->
    <div role="tabpanel" id="panel-post" aria-labelledby="tab-post" hidden={app.tab !== "post"}>
      <Composer mode="post" />
    </div>
  {/if}

  {#if app.view !== "unsupported"}
    <ShortcutCard />
    <ProtocolLinksCard />
    <Traces href={traced} />
  {/if}
</main>

<AboutFooter bind:this={aboutFooter} />
<AccountsSheet />
<PeopleSheet />
