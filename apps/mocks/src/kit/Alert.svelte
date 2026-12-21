<script>
  // SwiftUI: .alert(_:isPresented:actions:message:) and .confirmationDialog(_:isPresented:actions:).
  // `style="alert"` is the centred system alert; `style="dialog"` is the bottom action sheet on iPhone
  // (a popover on iPad and Mac, drawn here as the centred card).
  import { useDevice } from "../devices/context.js";
  import AppIcon from "./AppIcon.svelte";

  /**
   * @type {{
   *   title: string, message?: string, style?: 'alert'|'dialog',
   *   actions: { label: string, role?: 'cancel'|'destructive'|'default', preferred?: boolean, onclick?: () => void }[],
   *   onclose?: () => void
   * }}
   */
  let { title, message = "", style = "alert", actions, onclose } = $props();
  const d = useDevice();
  const sheetLike = $derived(style === "dialog" && d.sizeClass === "compact");
  const normal = $derived(actions.filter((a) => a.role !== "cancel"));
  const cancel = $derived(actions.find((a) => a.role === "cancel"));
</script>

<div class="layer" class:sheetLike role="presentation">
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="scrim" onclick={onclose}></div>
  {#if d.idiom === "mac"}
    <!-- macOS: a sheet attached to the window; app icon at the left, stacked push buttons, default in the accent colour. -->
    <div class="macalert" role="alertdialog" aria-label={title} aria-describedby="alert-msg">
      <div class="mrow">
        <AppIcon size="3.6em" />
        <div class="mtext">
          <strong>{title}</strong>
          {#if message}<span id="alert-msg">{message}</span>{/if}
        </div>
      </div>
      <div class="mbtns">
        {#each [...actions.filter((a) => a.role !== "cancel"), ...actions.filter((a) => a.role === "cancel")] as a}
          <button class="mbtn" class:def={a.preferred || (!a.role && a === actions[0] && !actions.some((x) => x.preferred))} class:destructive={a.role === "destructive"} onclick={() => { a.onclick?.(); }}>{a.label}</button>
        {/each}
      </div>
    </div>
  {:else if sheetLike}
    <div class="stack" role="alertdialog" aria-label={title}>
      <div class="card">
        {#if title || message}<div class="head">{#if title}<strong>{title}</strong>{/if}{#if message}<span>{message}</span>{/if}</div>{/if}
        {#each normal as a}
          <button class="act" class:destructive={a.role === "destructive"} onclick={() => { a.onclick?.(); }}>{a.label}</button>
        {/each}
      </div>
      {#if cancel}<button class="card cancel" onclick={() => { cancel.onclick?.(); onclose?.(); }}>{cancel.label}</button>{/if}
    </div>
  {:else}
    <div class="alert" role="alertdialog" aria-label={title} aria-describedby="alert-msg">
      <div class="head">
        <strong>{title}</strong>
        {#if message}<span id="alert-msg">{message}</span>{/if}
      </div>
      <div class="acts" class:row={actions.length === 2}>
        {#each actions as a}
          <button class="act" class:destructive={a.role === "destructive"} class:preferred={a.preferred} onclick={() => { a.onclick?.(); }}>{a.label}</button>
        {/each}
      </div>
    </div>
  {/if}
</div>

<style>
  .layer {
    position: absolute;
    inset: 0;
    z-index: 80;
    display: grid;
    place-items: center;
  }
  .layer:has(.macalert) .scrim {
    background: var(--scrim);
  }
  .layer:has(.macalert) {
    place-items: start center;
  }
  .macalert {
    position: relative;
    width: 24em;
    padding: 1.3em 1.4em 1.2em;
    box-sizing: border-box;
    border-radius: 0 0 1.1em 1.1em;
    background: var(--menu);
    -webkit-backdrop-filter: blur(40px) saturate(190%);
    backdrop-filter: blur(40px) saturate(190%);
    box-shadow: 0 16px 50px rgba(0, 0, 0, 0.35), inset 0 0 0 0.5px var(--glass-edge);
  }
  .mrow {
    display: flex;
    gap: 1em;
    align-items: flex-start;
  }
  .mtext {
    display: flex;
    flex-direction: column;
    gap: 0.35em;
    min-width: 0;
  }
  .mtext strong {
    font-size: 1.05em;
  }
  .mtext span {
    font-size: 0.92em;
    color: var(--label2);
  }
  .mbtns {
    display: flex;
    flex-direction: column;
    gap: 0.5em;
    margin-top: 1.1em;
  }
  .mbtn {
    min-height: 2em;
    border: 0;
    border-radius: 0.55em;
    background: var(--push);
    color: var(--label);
    font: inherit;
    box-shadow: 0 0.5px 1px rgba(0, 0, 0, 0.18), inset 0 0 0 0.5px var(--push-edge);
  }
  .mbtn.def {
    background: var(--tint);
    color: var(--on-tint);
    font-weight: 500;
  }
  .mbtn.destructive {
    color: var(--red);
  }
  .mbtn:hover {
    filter: brightness(0.96);
  }
  .layer.sheetLike {
    place-items: end center;
  }
  .scrim {
    position: absolute;
    inset: 0;
    background: var(--scrim);
  }
  .alert {
    position: relative;
    width: 17.2em;
    border-radius: 1.7em;
    background: var(--glass-strong);
    -webkit-backdrop-filter: blur(40px) saturate(190%);
    backdrop-filter: blur(40px) saturate(190%);
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.3), inset 0 0 0 0.5px var(--glass-edge);
    text-align: center;
    overflow: hidden;
  }
  :global([data-idiom="mac"]) .alert {
    border-radius: 0.9em;
    width: 21em;
  }
  .head {
    display: flex;
    flex-direction: column;
    gap: 0.25em;
    padding: 1.2em 1.1em 1.1em;
    font-size: 0.97em;
  }
  .head strong {
    font-size: 1.04em;
  }
  .head span {
    font-size: 0.88em;
  }
  .acts {
    display: flex;
    flex-direction: column;
    border-top: 0.5px solid var(--sep);
  }
  .acts.row {
    flex-direction: row;
  }
  .act {
    flex: 1;
    min-height: 2.9em;
    border: 0;
    background: transparent;
    font: inherit;
    color: var(--tint);
    border-top: 0.5px solid var(--sep);
  }
  .acts > .act:first-child {
    border-top: 0;
  }
  .row > .act + .act {
    border-left: 0.5px solid var(--sep);
  }
  .act.preferred {
    font-weight: 600;
  }
  .act.destructive {
    color: var(--red);
  }
  .act:active {
    background: var(--fill);
  }
  .stack {
    position: relative;
    width: calc(100% - 1.4em);
    margin-bottom: calc(var(--safe-bottom, 0px) + 0.4em);
    display: flex;
    flex-direction: column;
    gap: 0.5em;
  }
  .card {
    border-radius: 1.7em;
    background: var(--glass-strong);
    -webkit-backdrop-filter: blur(40px) saturate(190%);
    backdrop-filter: blur(40px) saturate(190%);
    box-shadow: inset 0 0 0 0.5px var(--glass-edge);
    overflow: hidden;
    text-align: center;
  }
  .card.cancel {
    border: 0;
    min-height: 3em;
    font: inherit;
    font-weight: 600;
    color: var(--tint);
  }
  .card .head {
    padding: 0.9em 1em;
    color: var(--label2);
  }
  .card .head strong {
    font-size: 0.85em;
    font-weight: 600;
  }
  .card .act:first-child {
    border-top: 0;
  }
  .card .act {
    display: block;
    width: 100%;
    border-top: 0.5px solid var(--sep);
  }
</style>
