<script>
  import { httpsUrl } from "./lib/url.js";
  import { app, openReply, start } from "./state.svelte.js";
  import AboutFooter from "./components/AboutFooter.svelte";
  import AccountsSheet from "./components/AccountsSheet.svelte";
  import ActionsPlaceholder from "./components/ActionsPlaceholder.svelte";
  import ActionButtons from "./components/ActionButtons.svelte";
  import Composer from "./components/Composer.svelte";
  import Header from "./components/Header.svelte";
  import LookupForm from "./components/LookupForm.svelte";
  import Messages from "./components/Messages.svelte";
  import Notices from "./components/Notices.svelte";
  import Outbox from "./components/Outbox.svelte";
  import PreviewActions from "./components/PreviewActions.svelte";
  import ProtocolLinksCard from "./components/ProtocolLinksCard.svelte";
  import ReauthCard from "./components/ReauthCard.svelte";
  import ServerLinks from "./components/ServerLinks.svelte";
  import ShareIcon from "./components/ShareIcon.svelte";
  import ShortcutCard from "./components/ShortcutCard.svelte";
  import SignInForm from "./components/SignInForm.svelte";
  import Tabs from "./components/Tabs.svelte";
  import TargetCard from "./components/TargetCard.svelte";
  import Unsupported from "./components/Unsupported.svelte";

  // Reads the accounts and the address before the first paint, then finishes any sign-in in flight.
  void start();

  const usable = $derived(app.view === "ready" || app.view === "loaded");
  const openingHost = $derived(httpsUrl(app.targetValue.trim())?.hostname ?? "");
  let aboutFooter = $state();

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
      Like, repost, reply, bookmark, follow and post on the Fediverse using the default
      <span class="symbol"><ShareIcon /> Share</span> card of your device.
    </p>
    {#if app.preview}
      <section id="preview">
        <h2 class="sr">Shared link</h2>
        <div class="card"><TargetCard object={app.preview} preview /></div>
        <PreviewActions object={app.preview} />
      </section>
    {:else if app.targetValue}
      <section id="pending-card">
        <h2>Shared link</h2>
        <p id="pending-link" class="quiet">{app.targetValue}</p>
      </section>
    {/if}
    <SignInForm />
    <p class="quiet">
      Your account details are saved only in this browser. Works with any ActivityPub API server
      (including the ActivityPub plugin for WordPress), Mastodon, and other compatible servers.
      <a href="#how-it-works" onclick={() => aboutFooter?.showDetails()}>Learn more</a>
    </p>
  {:else if app.view === "unsupported"}
    <Unsupported />
  {/if}

  {#if usable}<Tabs />{/if}
  {#if app.reauth && app.view !== "unsupported"}<ReauthCard />{/if}

  {#if usable}
    <!-- React: the link field belongs here, because React is the tab that takes a reference. -->
    <div role="tabpanel" id="panel-react" aria-labelledby="tab-react" hidden={app.tab !== "react"}>
      <LookupForm />
      <!-- What is on screen waits, dimmed and not clickable, while another link opens. -->
      {#if app.view === "loaded"}
        <section
          id="post"
          inert={app.opening || app.stale}
          aria-busy={app.opening ? "true" : undefined}
          data-loading={(app.opening && app.showProgress) || app.stale ? "" : undefined}
        >
          <div class="card">
            <TargetCard object={app.resolved} />
          </div>
          <!-- Names who the API buttons act as; the server links act as whoever is signed in there. -->
          {#if app.accounts.length > 1}<p class="quiet">Acting as @{app.current.handle}</p>{/if}
          {#if !app.resolved.isActor}
            <ActionButtons />
          {:else if app.resolved.author && app.resolved.mention}
            <div class="actions" data-count="1">
              <button type="button" id="write-reply" aria-expanded={app.replyOpen} aria-controls={app.replyOpen ? "reply-form" : undefined} disabled={app.busy} onclick={openReply}>Mention {app.resolved.mention}</button>
            </div>
          {/if}
          {#if app.replyOpen}<Composer mode="reply" />{/if}
          <ServerLinks />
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
  {/if}
</main>

<AboutFooter bind:this={aboutFooter} />
<AccountsSheet />
