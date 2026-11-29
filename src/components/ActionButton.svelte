<script>
  // One action: Like, Repost, Bookmark and Follow toggle (pressing one that is on undoes it); Reply opens
  // the composer.
  import { can } from "../lib/backend.js";
  import { ACTIONS } from "../lib/constants.js";
  import {
    actionLabel,
    app,
    doneLabel,
    explainLocked,
    lockedReason,
    openReply,
    perform,
    sentFor,
    undoLast,
  } from "../state.svelte.js";
  import ActionIcon from "./ActionIcon.svelte";
  import BusyLabel from "./BusyLabel.svelte";

  let { name } = $props();

  const object = $derived(app.resolved);
  const sent = $derived(sentFor(name));
  const toggle = $derived(name !== "reply");
  const key = $derived(app.busyKey === `undo:${name}` ? `undo:${name}` : `act:${name}`);
  const working = $derived(app.busyKey === key);
  // A server that gave no way to undo leaves the button on and not pressable. Reply and Repost are not
  // pressable when they could reach people the post wasn't meant for (lockedReason); a tap says why.
  const reason = $derived(object && !sent ? lockedReason(name) : "");
  const locked = $derived((toggle && Boolean(sent) && !sent.undo) || Boolean(reason));
  // A profile offers only Follow; a post whose author couldn't be verified offers no Follow; Bookmark
  // needs an API that has it.
  const hidden = $derived(
    object.isActor
      ? name !== "follow"
      : (name === "follow" && !object.author) ||
          (name === "bookmark" && !can(app.current, "bookmark")),
  );

  function press() {
    if (reason) void explainLocked(name);
    if (app.busy || locked) return;
    if (name === "reply") void openReply();
    else if (sent) undoLast(name);
    else perform(name);
  }
</script>

<button
  type="button"
  id={name === "reply" ? "write-reply" : undefined}
  data-action={name}
  aria-expanded={name === "reply" ? (app.replyOpen ? "true" : "false") : undefined}
  aria-controls={name === "reply" && app.replyOpen ? "reply-form" : undefined}
  aria-pressed={toggle ? Boolean(sent) : undefined}
  aria-busy={working ? "true" : undefined}
  aria-disabled={app.busy || locked ? "true" : undefined}
  {hidden}
  onclick={press}
>
  <ActionIcon {name} />
  <BusyLabel
    {key}
    idle={sent ? doneLabel(name) : actionLabel(name)}
    busy={ACTIONS[name].doing}
    reserve={[actionLabel(name), doneLabel(name), "Undoing…"]}
  />
</button>
