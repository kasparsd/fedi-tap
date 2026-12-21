# Every account's actions inline

Goal: no account switcher. Opening a post or profile shows one row of actions per connected account under it, so a person can like from any account, or start a reply from a particular one, in one tap. The Post tab writes to all accounts at once, with the same words by default and an override for each account. The same model suits the iOS build, which keeps its own state: the account side (`src/lib/`) is unchanged by this and the page-level state is the only thing that moves.

## Decisions

- **No current account.** Nothing is "selected": `app.current`, `others`, `selectedActorId`, the header circles, `switchAccount` and the order-swapping in `accounts.js` are removed. Accounts are listed in the order they were connected.
- **The header is the mark and a Settings button.** The "⁂tap" link sits at the start on every screen, and a Settings button at the end opens the Accounts dialog (which is now only for adding, removing and seeing which need reconnecting; nothing in it switches). The dialog is titled Settings, with Accounts as its first section.
- **Every account reads the link itself, all at once.** Post ids belong to the account's own server, so each usable account resolves the opened link through its backend. The card shows the first answer; each account's row fills in as its server answers. An account that can't open the link shows a short reason in its own row and no actions. If none can, the failure is shown as before, in the lookup section. The state keeps `lanes` (`actor -> { status, object, problem }`) beside `resolved` (the object the card shows) and `cardActor` (whose answer it is).
- **Reading a link must not wait for the slowest server.** `withAccount` held the cross-tab lock for the whole task, so reading as three accounts ran one after another. The lock now covers only reading and renewing the stored token, and the task runs outside it with the account's own copy; a renewal under the lock adopts a token another tab already renewed rather than spending a refresh token twice.
- **A fieldset per account, boxed only when there is more than one.** One account looks as it did (its legend is read out, not drawn). With several, each lane is a fieldset boxed with the card's rule and radius, its legend (avatar and handle) on the top edge, so one account's controls are grouped by shape as well as by label. A row has Like, Repost, Reply and Bookmark where the account's server has them, Follow for the author, and the links its server offers (`ServerLinks`). A profile row has Follow, and Mention where it can be written.
- **Reply opens under the row that was pressed, and stays that account's.** A reply is never wanted from several accounts with the same words, so each account's row has its own slide-out and its own draft (one open at a time; pressing Reply on another row sets the first one's draft aside, and it is back when that row is opened again). Nothing is copied between accounts. Only the Post tab is a shared view of all accounts.
- **Reconnecting is per account.** An account that needs reconnecting has its own card above the link field (not a screen) and no row.
- **The Post tab is one compose view, with the accounts as opt-ins below it.** The shared box, images, Visibility and Language come first, so writing is the focus; "Post to" lists each account as a lane with a checkbox (on by default) and "Customize for this account", which gives it its own box. The count is for the tightest account sharing the words; a notice names an account the words are too long for and sending waits. Each lane is boxed, previews what the account will post and carries a "!" flag with a line per problem (over its limit; a handle of another network with no counterpart chosen). A handle that isn't an account's network's gets a "Who is … here?" field in its lane (a people search to pick from is a follow-up) (backends say what fits through `mentions.fits`). An account that can't send the visibility asked for is shown as not posting, with the reason. An account with no image upload posts the words only. Sending goes account by account; the ones that went are switched off, so what is left to retry is only what failed.
- **Actions run one at a time.** The page still has one task, so a second tap while one runs is ignored, as before; each account's buttons are keyed by account (`act:<actor>:<action>`).

## Alignment with the native apps plan (PR 27)

The iOS plan (`docs/plans/native-apple-apps.md` on `claude/optimistic-goodall-bfofhw`) reaches the same model for acting: one card per connected account under the post, no switcher, each card looks the post up through its own server and loads or fails independently (with Retry), an account whose session ended says so in its card, no "do it as all accounts" button, and the composer is the only account picker. The web app takes its Retry and the independent loading from there. Where they differ, for the owner to settle across both:

- **Which accounts a new post goes to.** Web (this plan, as asked): every account on, the same words by default, each switched off or given words of its own. Native plan: the From row starts with the current account only, is not remembered, and has one text for all with the strictest limits ("Writing a different text per account is out of scope"), and no "current account" exists on the web.
- **Visibility.** Web: shared choice, an account that can't send it is switched off with the reason. Native: only what every selected account supports is offered.
- **Card order.** Web: the order accounts were connected. Native: the most recently used first.
- **Card heading.** Native names each card's service ("Mastodon", "WordPress", "Bluesky"); the web lane shows the avatar and handle only.
- **A reply from a card** keeps that account's own draft on the web; the native plan doesn't say.

## Todos

- [x] `withAccount`: lock only around the token, task outside it; tests
- [x] `accounts.js`/`store.js`/`signin.js`: drop current, others and selection; tests
- [x] State: lanes, fan-out `findTarget`, per-account `perform`, `undoLast`, `lockedReason`, `openReply`, reply for the pressed account, held reply by account
- [x] State: multi-account post draft (`off`, `texts`), per-account counts and visibility, shared image limits, `sendCompose("post")` across accounts, saved drafts
- [x] Components: Header (mark + Settings), Accounts dialog (no switching), per-account reauth cards, `AccountActions` row, post account rows in the composer, placeholder while loading
- [x] A lane that couldn't open the link has Try again (`retryLane`)
- [x] Post tab: a box per account, synced by default, handle replacement (`src/lib/handles.js`, `mentions` in backends, `e2e/atproto/post-accounts.spec.js`)
- [ ] End-to-end tests moved to the inline model (accounts, actions, compose, session, signin, loading, outbox, links, atproto, slow, fast, built)
- [ ] Docs: `docs/ux/components.md` (header, accounts, post, composer), `docs/development.md`, README, a checkpoint with screenshots; delete this plan once done

## Next: customizing more than the words, and threads

- Customize today covers the words (and handle swaps). The same opt-in should cover images (leave them out, or trim to the account's limit, on a per-account basis; upload any number and let each account send the first it takes), language and visibility, each defaulting to the shared choice.
- Threads: a post becomes a list of parts, each with its own words and images, sent as a chain of replies to the previous part (Bluesky: root and parent; Mastodon: `in_reply_to_id`). The shared view edits the parts; an account that takes fewer characters could split the shared words into parts itself (the count then shows how many parts each account needs instead of an error). Draft state moves from one `text` to `parts: [{text, images}]` with `texts` and `swaps` per part, and `compose` takes the previous part's result as its reply target. Not started.
