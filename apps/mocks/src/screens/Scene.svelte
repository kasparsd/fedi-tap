<script>
  // Renders the whole device screen from the World's UI state: the host app behind (Safari, Photos, FediTap,
  // system screens), then whatever is presented over it (system share sheet, the extension, sign-in).
  // Flows only set state on the World; the Scene turns it into pixels. On the Mac the scene sits in a window.
  import { useDevice, useWorld } from "../devices/context.js";
  import { CONSENT } from "../model/fixtures.js";
  import Alert from "../kit/Alert.svelte";
  import AuthSession from "../kit/AuthSession.svelte";
  import SystemShareSheet from "../kit/SystemShareSheet.svelte";
  import AppHome from "./AppHome.svelte";
  import HomeHost from "./HomeHost.svelte";
  import Onboarding from "./Onboarding.svelte";
  import PhotosHost from "./PhotosHost.svelte";
  import SafariHost from "./SafariHost.svelte";
  import ShareExtension from "./ShareExtension.svelte";
  import SplitScene from "./SplitScene.svelte";
  import SystemHost from "./SystemHost.svelte";

  const w = useWorld();
  const d = useDevice();
  const ui = $derived(w.ui);
  const shared = $derived(w.target(ui.shareTarget));
  const photoCount = $derived(ui.photosSelected.length);
  const authAcct = $derived(ui.auth?.network === "atproto" ? `@${ui.auth.handle || w.account(ui.auth.accountId)?.handle || "mira.pds.example"}` : `@${w.account(ui.auth?.accountId ?? "")?.handle ?? "mira"}`);
</script>

{#snippet overlays()}
  {#if d.idiom === "mac" && ui.system}<SystemHost />{/if}

  {#if ui.share === "system"}
    <SystemShareSheet
      kind={ui.shareTarget === "photos" ? "photos" : "link"}
      title={ui.shareTarget === "photos" ? "Photos" : shared?.title ?? shared?.author?.name ?? "Page"}
      subtitle={ui.shareTarget === "photos" ? `${photoCount} selected` : shared?.url.replace("https://", "") ?? ""}
      count={photoCount}
      onchoose={() => (ui.shareTarget === "photos" ? (w.ui.share = "ext", w.openPhotos()) : w.chooseFediTapInShare())}
      onclose={() => w.closeShare()}
    />
  {:else if ui.share === "ext"}
    <ShareExtension />
  {/if}

  {#if ui.sx.perm}
    <Alert
      title="“FediTap” Would Like to Access Data from All Websites"
      message="This lets FediTap read the address and Fediverse tags of pages you visit in Safari. Only grant this if you trust it."
      actions={[
        { label: "Don’t Allow", role: "cancel", onclick: () => (ui.sx.perm = false) },
        { label: "Allow for One Day", onclick: () => { ui.sx.perm = false; w.sxDetect = true; } },
        { label: "Always Allow", preferred: true, onclick: () => { ui.sx.perm = false; w.sxDetect = true; } },
      ]}
    />
  {/if}

  {#if ui.auth}
    <AuthSession
      stage={ui.auth.stage}
      host={ui.auth.host}
      acct={authAcct}
      consent={CONSENT[ui.auth.service === "Bluesky" ? "Bluesky" : "Mastodon"]}
      service={ui.auth.service ?? "Mastodon"}
      onContinue={() => w.authContinue()}
      onCancel={() => w.authCancel()}
      onApprove={() => w.authApprove()}
    />
  {/if}
{/snippet}

{#snippet host()}
  {#if ui.host === "safari"}<SafariHost {overlays} />
  {:else if ui.host === "photos"}<PhotosHost {overlays} />
  {:else if ui.host === "feditap"}
    {#if ui.app.onboarding && d.idiom !== "mac"}<Onboarding />{:else}<AppHome {overlays} />{/if}
  {:else if ui.host === "shortcuts"}<SystemHost />
  {:else if ui.host === "actionbutton"}<SystemHost />
  {:else}<HomeHost />{/if}

  {#if d.idiom !== "mac" && ui.system && ui.host !== "shortcuts" && ui.host !== "actionbutton"}<SystemHost />{/if}
{/snippet}

{#if d.idiom === "mac"}
  {@render host()}
{:else if d.device === "ipad" && ui.layout === "split"}
  <SplitScene {overlays} />
{:else}
  {@render host()}
  {@render overlays()}
{/if}
