<script>
  // What one account can do with the loaded post or profile, under it: Like, Repost, Reply and Bookmark
  // (where its server has them), Follow, the reply form it opens, and the links its server offers. With
  // more than one account each row names its account. An account whose server couldn't open the link
  // says why instead of offering actions it can't do.
  import { can, networkOf } from "../lib/backend.js";
  import { serverActions } from "../lib/discovery.js";
  import { app, elsewhereOnly, laneOf, openReply, retryLane } from "../state.svelte.js";
  import AccountName from "./AccountName.svelte";
  import ActionButton from "./ActionButton.svelte";
  import ActionIcon from "./ActionIcon.svelte";
  import Avatar from "./Avatar.svelte";
  import Composer from "./Composer.svelte";
  import ReauthCard from "./ReauthCard.svelte";
  import ServerLinks from "./ServerLinks.svelte";

  let { account, letters = "" } = $props();

  const lane = $derived(laneOf(account.actor));
  const object = $derived(lane?.object);
  const named = $derived(app.accounts.length > 1);
  const profile = $derived(object?.isActor === true);
  const bookmarkable = $derived(can(account, "bookmark"));
  const replyUnknown = $derived(object && !profile && !object.visibility);
  const grouped = $derived(object ? serverActions(account, object).length > 0 : false);
  // How many buttons are showing, which sets how they are laid out.
  const mentionable = $derived(profile && Boolean(object.author && object.mention));
  const count = $derived(
    profile ? 1 + (mentionable ? 1 : 0) : 3 + (bookmarkable ? 1 : 0) + (object?.author ? 1 : 0),
  );
</script>

<!-- The lane is one fieldset: the account's own controls, named by its legend (drawn when there are several
     accounts, read out otherwise) and boxed with the same rule and radius as the post above. -->
<fieldset
  class="lane"
  data-lane={account.actor}
  data-controls
  data-named={named ? "" : undefined}
  data-status={account.needsReauth ? "reauth" : lane?.status}
>
  <legend class={named ? "lane-name" : undefined}>
    {#if named}
      <Avatar {account} {letters} /> <AccountName handle={account.handle} />
    {:else}
      Actions as @{account.handle}
    {/if}
  </legend>
  {#if account.needsReauth}
    <ReauthCard {account} />
  {:else if !lane || lane.status === "loading"}
    <p class="quiet" role="status">Loading…</p>
  {:else if lane.status === "failed" && elsewhereOnly(account)}
    <p class="quiet" data-lane-elsewhere>This link isn’t on {networkOf(account)}, so this account can’t act on it.</p>
  {:else if lane.status === "failed"}
    <p class="quiet" data-lane-problem><strong>{lane.problem.title}</strong> {lane.problem.message}</p>
    <button type="button" data-action="retry" aria-disabled={app.busy ? "true" : undefined} onclick={() => retryLane(account.actor)}>Try again</button>
  {:else}
    {#if object.id !== app.resolved?.id && object.excerpt}
      <!-- This account's server shows another object (another network's copy of the page): say which. -->
      <p class="quiet" data-lane-object>{object.handle ? `${object.handle}: ` : ""}{object.excerpt}</p>
    {/if}
    {#if grouped}<h3 class="group-label">Using API</h3>{/if}
    <div class="actions" data-count={count}>
      {#if !profile}
        <ActionButton {account} name="like" />
        <ActionButton {account} name="repost" />
        <ActionButton {account} name="reply" />
        {#if bookmarkable}<ActionButton {account} name="bookmark" />{/if}
      {/if}
      <ActionButton {account} name="follow" />
      {#if mentionable}
        <button
          type="button"
          data-action="mention"
          aria-expanded={app.replyFor === account.actor ? "true" : "false"}
          aria-controls={app.replyFor === account.actor ? "reply-form" : undefined}
          disabled={app.busy}
          onclick={() => openReply(account.actor)}
        ><ActionIcon name="mention" />Mention</button>
      {/if}
    </div>
    {#if replyUnknown}
      <p class="quiet" data-reply-unavailable>
        This post doesn’t say who can see it, so FediTap can’t reply to it safely.
      </p>
    {/if}
    {#if app.replyFor === account.actor}<Composer mode="reply" />{/if}
    <ServerLinks {account} {object} />
  {/if}
</fieldset>
