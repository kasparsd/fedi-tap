---
title: Handles in the link field, and a profile's recent posts
description: The field that opens a post or profile also takes @user@example.com, and a resolved profile (or a post's author) can list their recent posts, each openable with the usual actions.
---

# Handles in the link field, and a profile's recent posts

Goal: the field that opens a post or profile also takes `@user@example.com`, and a resolved profile (or a post's author) can list their recent posts, each openable with the usual actions.

## Decisions

- A handle is turned into a profile link in the browser by WebFinger (as sign-in does), then opened like any link, so every check on the object stays the same and no server has to understand handles. The field then shows the link, which is also what `?url=` carries.
- Recent posts come from the account's own server: the ActivityPub proxy reads the actor's outbox (first page, then `next`, all on the actor's origin), Mastodon lists the account's statuses. Items are shown as text only; opening one is a normal lookup of its id, which checks it again. No address from an outbox is rendered as a link.
- A target carries `outbox` when its author's posts can be listed: the outbox address (ActivityPub) or the account id (Mastodon).

## Todos

- [x] `actorForHandle`, handles in `findTarget` and paste
- [x] `outbox` on targets, `backend.outbox`, ActivityPub and Mastodon
- [x] State, `Outbox.svelte`, styles
- [x] Mock server: WebFinger `self`, outboxes, Mastodon statuses
- [x] Unit and e2e tests, docs
