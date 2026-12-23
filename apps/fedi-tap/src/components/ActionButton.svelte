<script>
  // One action of one account: Like, Repost, Bookmark and Follow toggle (pressing one that is on undoes it);
  // Reply opens that account's own form under its row.
  import { can } from "../lib/backend.js";
  import { ACTIONS } from "../lib/constants.js";
  import {
    actionLabel,
    app,
    doneLabel,
    explainLocked,
    laneOf,
    lockedReason,
    openReply,
    perform,
    sentFor,
    undoLast,
  } from "../state.svelte.js";
  import ActionIcon from "./ActionIcon.svelte";
  import BusyLabel from "./BusyLabel.svelte";

  let { account, name } = $props();

  const actor = $derived(account.actor);
  const object = $derived(laneOf(actor)?.object);
  const sent = $derived(sentFor(actor, name));
  const toggle = $derived(name !== "reply");
  const key = $derived(app.busyKey === `undo:${actor}:${name}` ? `undo:${actor}:${name}` : `act:${actor}:${name}`);
  const working = $derived(app.busyKey === key);
  // A server that gave no way to undo leaves the button on and not pressable. Reply and Repost are not
  // pressable when they could reach people the post wasn't meant for (lockedReason); a tap says why.
  const reason = $derived(object && !sent ? lockedReason(actor, name) : "");
  const locked = $derived((toggle && Boolean(sent) && !sent.undo) || Boolean(reason));
  // A profile offers only Follow; a post whose author couldn't be verified offers no Follow; Bookmark
  // needs an API that has it.
  const hidden = $derived(
    !object ||
      (object.isActor
        ? name !== "follow"
        : (name === "follow" && !object.author) ||
            (name === "bookmark" && !can(account, "bookmark"))),
  );

  function press() {
    if (reason) void explainLocked(actor, name);
    if (app.busy || locked) return;
    if (name === "reply") void openReply(actor);
    else if (sent) undoLast(actor, name);
    else perform(actor, name);
  }
</script>

<button
  type="button"
  data-action={name}
  aria-expanded={name === "reply" ? (app.replyFor === actor ? "true" : "false") : undefined}
  aria-controls={name === "reply" && app.replyFor === actor ? "reply-form" : undefined}
  aria-pressed={toggle ? Boolean(sent) : undefined}
  aria-busy={working ? "true" : undefined}
  aria-disabled={app.busy || locked ? "true" : undefined}
  {hidden}
  onclick={press}
>
  <ActionIcon {name} />
  <BusyLabel
    {key}
    idle={sent ? doneLabel(name, sent) : actionLabel(name)}
    busy={ACTIONS[name].doing}
    reserve={[actionLabel(name), doneLabel(name, sent), "Undoing…"]}
  />
</button>
