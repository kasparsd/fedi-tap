import { inExtension, signedIn } from "./helpers.js";

const TEXT = "Congratulations! The lighthouse is worth the early start.";

/** @type {import('./index.js').Flow} */
export default {
  id: "F4",
  title: "Reply from the Share sheet",
  group: "Share sheet",
  devices: ["iphone", "ipad", "mac"],
  summary: "Composer in the sheet: replying as one account, visibility, language, character count, send; a failure keeps the draft.",
  base(w) {
    signedIn(w);
  },
  steps: [
    {
      id: "post",
      title: "The post",
      set: (w) => inExtension(w, "post"),
      next: "Tap Reply in your account’s card",
      advanceWhen: (w) => w.ui.extView === "reply",
      notes: [
        "UX: Reply is an action in the account’s card like the others; it opens the composer in the same sheet, as that account.",
        "UX: If the post doesn’t say who can see it, FediTap says it can’t reply safely (as the web app does).",
      ],
    },
    {
      id: "empty",
      title: "Reply composer",
      set: (w) => {
        inExtension(w, "post");
        w.openReply();
      },
      next: "Type your reply",
      advanceWhen: (w) => w.extDraft.text.trim().length > "@noor@pixel.example".length + 3,
      notes: [
        "UX: Like Mail and Messages: the editor first, the keyboard up (it is drawn, so the space is judged honestly) and the secondary controls in the bar above it: photos, who can see it, language and the characters left. Cancel and Post are not in the navigation bar (see below); no From row for a reply (it comes from the one account that can see the post; the rule lives in the plan, not on screen).",
        "UX: The original post is the same card as above the action cards in the Share card (same component, size, avatar, text, meta and “Found on this page” line), not a special summary box. “Replying as @mira@social.example”, with the account’s monogram, sits under the text area and names the account whose card was used. There is no From row: a reply always comes from the one account you pressed Reply in (with several accounts, each card’s Reply replies as that account; F8). The author’s handle is prefilled.",
        "UX: Cancel (standard bordered, leading) and Post (the one prominent button, trailing) are one row directly below the text area, above the keyboard’s accessory bar, instead of in the navigation bar at the top of the screen (owner decision: actions next to the text and the keyboard, where the thumb is). The bar keeps only the title. The row is pinned, so it stays visible with the keyboard up and at large text sizes; the content above it scrolls. On the Mac and iPad the same row shows Esc and ⌘↩.",
        "SwiftUI: `.safeAreaInset(edge: .bottom) { HStack { Button(\"Cancel\", role: .cancel) { … }.keyboardShortcut(.cancelAction); Spacer(); Button(\"Post\") { … }.buttonStyle(.borderedProminent).keyboardShortcut(.defaultAction) } }` on the form (or a row after the `TextEditor` when there is room), with `.toolbar` carrying only the title.",
        "Risk: This departs from Mail’s and Messages’ top Cancel/Send placement, deliberately; if App Review or users find it odd, the buttons can move back into `.toolbar` without touching the rest of the composer.",
        "SwiftUI: `TextEditor` with `.focused($focus)`; `ToolbarItemGroup(placement: .keyboard)` for the bar; sheet `presentationDetents([.large])` with `.presentationDragIndicator(.hidden)`. On iPad and Mac the same bar sits at the bottom of the sheet (there is no on-screen keyboard).",
      ],
    },
    {
      id: "typed",
      title: "Writing",
      set: (w) => {
        inExtension(w, "post");
        w.openReply();
        w.extDraft.text += TEXT;
      },
      next: "Tap Post",
      advanceTo: "replied",
      advanceWhen: (w) => !!w.ui.status?.text.startsWith("Reply sent"),
      notes: [
        "UX: The counter in the bar counts down the characters left, in the label colour near the limit and red past it (with the strictest server named when several accounts post); Post is disabled when over. Crossing a threshold is announced to VoiceOver.",
        "UX: Visibility (globe, lock.open, lock, at) and language are menus in the bar, with a checkmark on the choice; language lists recents first and “More Languages…” for the rest. They default from Settings (F14); changing them affects this post only.",
        "SwiftUI: `Menu { Picker(\"Who Can See It\", selection:) { … } } label: { Label(…) }`; for a long language list `.pickerStyle(.navigationLink)` with search. The counter is a `Text` bound to `text.count`.",
        "UX: Decided: the counter follows each server’s rules. On Mastodon-API servers a link counts as 23 characters and a mention counts only its user name, as Mastodon does; elsewhere every character counts. FediTapKit ports the rule.",
      ],
    },
    {
      id: "sending",
      title: "Sending",
      set: (w) => {
        inExtension(w, "post");
        w.openReply();
        w.extDraft.text += TEXT;
        w.extDraft.sending = true;
      },
      next: "Wait a moment",
      notes: ["UX: Post shows a spinner and the text stays put. The sheet stays open until the server answers (see F6 for closing early)."],
    },
    {
      id: "failed",
      title: "It failed",
      set: (w) => {
        inExtension(w, "post");
        w.openReply();
        w.extDraft.text += TEXT;
        w.extDraft.error = { title: "Couldn’t send.", message: "pixel.example didn’t answer. Your post is kept." };
      },
      next: "Tap Post again when you’re ready",
      notes: [
        "UX: The text stays; the error says what happened and what is safe (“Your post is kept.”). No alert dialog, no lost words. Cancel with text asks Delete Draft / Save Draft / Cancel (a confirmation dialog), never discards silently.",
        "UX: If the person closes the sheet, the text goes to the shared outbox and the app lists it in Recent.",
        "SwiftUI: inline error `Label`, announced with `AccessibilityNotification.Announcement`.",
      ],
    },
    {
      id: "replied",
      title: "Replied",
      set: (w) => {
        inExtension(w, "post");
        w.ui.status = { id: "r", text: "Reply sent", accountId: "mira" };
      },
      next: "Tap Close (x)",
      advanceWhen: (w) => w.ui.share === null,
      notes: [
        "UX: Back at the post with a short state line in that account’s card (“Reply sent”: a reply has no on/off button, so this one adds something), a success haptic and a VoiceOver announcement; there is no toast. Replies can’t be undone from here; the server owns them (delete in the server’s own app).",
        "Q: Offer “View reply” opening the server’s page in Safari?",
      ],
    },
  ],
};
