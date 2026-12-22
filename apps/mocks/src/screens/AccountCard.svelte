<script>
  // One account's card under the post: who acts (avatar, name, handle), then the actions that account's server supports
  // (its `caps.actions`, never a check on the protocol), with that account's own state for this post. The card resolves
  // the post through its own account's backend, so it loads, fails ("Can't Reach …") or says "Signed Out" on its own; the other cards keep
  // working. Anything to say about this account (signed out, can't reach its server, a failed action, a sent reply) is one CardNotice at the bottom of the card, below the buttons or in their place. An account that can't act on
  // this link has no card at all: it is a row in the "Other Accounts" section after the cards (OtherAccounts).
  // Actions are icon-over-label buttons in one row (as in Mail's and Photos' action rows); at accessibility text sizes
  // they reflow to icon-beside-label rows. Each is a toggle: the symbol fills, the label changes ("Liked") and it takes
  // its colour only while on; pressing again undoes. Every target is at least 44 pt tall.
  // SwiftUI: a `Section { … } header: { Label { VStack { Text(name); Text(handle).font(.footnote) } } icon: { AvatarView } }`
  // in the shared `List`/`ScrollView` (`ForEach(accounts)`), `.task(id: account.id) { await backend(for: account).resolve(link) }`
  // for the card's own load, and the actions in `ViewThatFits { HStack { ForEach(actions) { Toggle(isOn:) { Label(…) }
  // .toggleStyle(.button).labelStyle(.verticalIconAbove) } }; Grid { … } }` (a custom `LabelStyle`); `.sensoryFeedback`
  // on success; `.accessibilityElement(children: .contain)` with the account in each label, so VoiceOver says "Like, as @mira".
  import { useWorld } from "../devices/context.js";
  import Avatar from "../kit/Avatar.svelte";
  import CardNotice from "../kit/CardNotice.svelte";
  import Icon from "../kit/Icon.svelte";

  /**
   * @type {{
   *   account: import('../model/fixtures.js').Account, targetId: string, where: 'ext'|'app', single?: boolean,
   *   onreply: (accountId: string) => void
   * }}
   */
  let { account, targetId, where, single = false, onreply } = $props();
  const w = useWorld();
  const t = $derived(w.target(targetId));
  const profile = $derived(t?.kind === "profile");
  const state = $derived(w.cardState(account.id));
  const r = $derived(w.reaction(targetId, account.id));
  const who = $derived(w.full(account));
  /** What this card acts on when the shared page names an object on each network ("Bluesky post"), else the server software. */
  const actsOn = $derived(w.actsOn(targetId, account));
  const hint = $derived(actsOn || (account.serverKind === "Mastodon" ? "" : account.serverKind));
  const status = $derived(w.ui.status?.accountId === account.id ? w.ui.status : null);
  const ready = $derived(w.readyAction && w.readyAction.targetId === targetId && w.readyAction.accountId === account.id ? w.readyAction.kind : "");
  // A locked account's Follow answers in place: the button reads "Requested" with a clock, in secondary label colour.
  const followWords = $derived(r.follow === "yes" ? "Following" : r.follow === "requested" ? "Requested" : "Follow");
  const followIcon = $derived(r.follow === "requested" ? "clock" : "person.fill.checkmark");

  /** @typedef {{ kind: 'like'|'repost'|'bookmark'|'follow'|'reply'|'mention', off: string, on?: string, icon: string, onIcon?: string }} Act */
  /** @type {Act[]} */
  const all = $derived([
    { kind: "like", off: "Like", on: "Liked", icon: "heart" },
    { kind: "repost", off: "Repost", on: "Reposted", icon: "arrow.2.squarepath" },
    { kind: "bookmark", off: "Bookmark", on: "Bookmarked", icon: "bookmark" },
    { kind: "reply", off: "Reply", icon: "arrowshape.turn.up.left" },
    { kind: "follow", off: "Follow", on: followWords, icon: "person.badge.plus", onIcon: followIcon },
  ]);
  const actions = $derived(
    profile
      ? [all[4], ...(w.can(account, "reply") ? [{ kind: "mention", off: "Mention", icon: "at" }] : [])].filter((a) => a.kind === "mention" || w.can(account, "follow"))
      : all.filter((a) => w.can(account, /** @type {import('../model/fixtures.js').ActionName} */ (a.kind))),
  );
  /** The one notice about this account, if any: symbol, sentence, at most one action. */
  const notice = $derived.by(() => {
    if (state === "loading") return { icon: "", busy: true, text: `Looking Up on ${account.server}…` };
    if (state === "failed") return { icon: "wifi.exclamationmark", error: false, text: `Can’t Reach ${account.server}`, action: "Try Again", run: () => w.retryLookup(account.id) };
    if (state === "ended") return { icon: "person.crop.circle.badge.exclamationmark", error: false, text: "Signed Out", action: "Sign In", run: () => w.reconnect(account.id, where) };
    if (status) {
      const bad = status.tone === "bad";
      if (bad) return { icon: "exclamationmark.circle.fill", error: true, text: status.text, action: status.retry ? "Try Again" : "", run: () => w.retryStatus() };
      return { icon: "checkmark", error: false, text: status.text, action: status.view ? "View Reply" : "", run: () => w.viewReply() };
    }
    if (ready) return { icon: "hand.tap", text: `Ready to ${ready[0].toUpperCase()}${ready.slice(1)}` };
    return null;
  });
  const hideActs = $derived(state === "failed" || state === "ended");

  /** @param {Act} a */
  function press(a) {
    if (a.kind === "reply" || a.kind === "mention") onreply(account.id);
    else w.act(a.kind, targetId, account.id);
  }
</script>

<section class="card" class:single class:noacts={hideActs} aria-label="Actions as {who}">
  <header>
    <Avatar name={account.name} hue={account.hue} size="2.3em" badge={state === "ended" ? "!" : ""} />
    <span class="who">
      {#if !single}<strong>{account.name}</strong>{/if}
      <span class="handle" class:solo={single}>{who}{hint ? ` · ${hint}` : ""}</span>
    </span>
  </header>

  {#if state === "loading"}
    <div class="skel" aria-hidden="true">{#each actions as _}<span></span>{/each}</div>
  {:else if !hideActs}
    <div class="acts" role="group" aria-label="Actions as {who}">
      {#each actions as a (a.kind)}
        {@const toggle = !!a.on}
        {@const on = toggle && (a.kind === "follow" ? r.follow !== "no" : w.isOn(/** @type {'like'|'repost'|'bookmark'} */ (a.kind), targetId, account.id))}
        {@const busy = w.ui.busy === a.kind && w.ui.busyId === account.id}
        <button
          class="act"
          class:on
          class:requested={a.kind === "follow" && r.follow === "requested"}
          class:ready={ready === a.kind}
          aria-pressed={toggle ? on : undefined}
          aria-label="{on ? a.on : a.off}, as {who}"
          aria-busy={busy || undefined}
          onclick={() => press(a)}
        >
          {#if busy}
            <svg class="spin" viewBox="0 0 24 24" width="1.4em" height="1.4em" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 3a9 9 0 1 1-9 9" opacity=".9" /></svg>
          {:else}
            <Icon name={on && a.onIcon ? a.onIcon : a.icon} filled={on && a.kind !== "follow"} size="1.4em" />
          {/if}
          <span class="lbl">{on ? a.on : a.off}</span>
        </button>
      {/each}
    </div>
  {/if}
  {#if notice}
    <CardNotice icon={notice.icon} error={notice.error} busy={notice.busy} action={notice.action} onaction={notice.run}>{notice.text}</CardNotice>
  {/if}
</section>

<style>
  .card {
    margin: 0 var(--inset);
    padding: 0.75em 0.35em 0.4em;
    border-radius: var(--radius-card);
    background: var(--cell);
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    gap: 0.35em;
  }
  .card:has(:global(.notice)) {
    padding-bottom: 0;
  }
  .card.noacts header {
    padding-bottom: 0.45em;
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.65em;
    padding: 0 0.65em;
  }
  .who {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.2;
  }
  strong {
    font-size: 0.95em;
    font-weight: 600;
  }
  .handle {
    font-size: 0.8em;
    color: var(--label2);
    overflow-wrap: anywhere;
  }
  .handle.solo {
    font-size: 0.88em;
  }
  .acts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(max(3.7em, 44px), 1fr));
    gap: 0.15em;
  }
  .act {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-start;
    gap: 0.25em;
    min-height: 3.5em;
    padding: 0.55em 0 0.45em;
    border: 0;
    border-radius: 0.75em;
    background: transparent;
    color: var(--tint);
    font: inherit;
    -webkit-tap-highlight-color: transparent;
  }
  .lbl {
    font-size: 0.65em;
    line-height: 1.15;
    text-align: center;
    overflow-wrap: break-word;
  }
  .act.on .lbl {
    font-weight: 600;
  }
  .act.requested {
    color: var(--label2);
  }
  .act.ready {
    box-shadow: 0 0 0 0.14em var(--tint);
  }
  .act:active {
    background: var(--fill);
  }
  .act:hover {
    background: var(--hover);
  }
  /* Narrow card or large text: icon beside label, two columns, then one. */
  @container (max-width: 17em) {
    .acts {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .act {
      flex-direction: row;
      justify-content: flex-start;
      min-height: 2.9em;
      padding: 0.4em 0.5em;
      gap: 0.45em;
      min-width: 0;
    }
    .lbl {
      font-size: 0.82em;
      text-align: left;
      min-width: 0;
    }
  }
  @container (max-width: 11.5em) {
    .acts {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .skel {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(max(3.7em, 44px), 1fr));
    gap: 0.35em;
    padding: 0.25em 0 0;
  }
  .skel span {
    height: 2.9em;
    border-radius: 0.75em;
    background: var(--fill2);
    animation: pulse 1.4s ease-in-out infinite;
  }
  @keyframes pulse {
    50% {
      opacity: 0.55;
    }
  }
  .spin {
    animation: spin 0.9s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  :global([data-idiom="mac"]) .lbl {
    font-size: 0.85em;
  }
  :global([data-idiom="mac"]) .act {
    min-height: 3.6em;
  }
</style>
