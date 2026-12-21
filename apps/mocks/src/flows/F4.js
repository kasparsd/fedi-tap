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
        "UX: Like Mail and Messages: the editor first, the keyboard up (it is drawn, so the space is judged honestly) and the secondary controls in the bar above it: photos, who can see it, language and the characters left. Cancel and Post are in the navigation bar (see below); no From row for a reply (it comes from the one account that can see the post; the rule lives in the plan, not on screen).",
        "UX: The original post is the same card as above the action cards in the Share card (same component, size, avatar, text, meta), not a special summary box (“Found on this page” is the footer under the card in the Share card, not part of it). “Replying as @mira@social.example” is the footer under the text area and names the account whose card was used. There is no From row: a reply always comes from the one account you pressed Reply in (with several accounts, each card’s Reply replies as that account; F8). The author’s handle is prefilled.",
        "UX: Cancel (leading) and Post (trailing, the one prominent button) are in the navigation bar, where the system puts them (Mail, Messages): the owner would rather have them near the keyboard but chose the convention people expect over reach. They are glass toolbar buttons, so they stay visible with the keyboard up and at large text sizes. On the Mac and iPad the buttons show Esc and ⌘↩.",
        "SwiftUI: `.toolbar { ToolbarItem(placement: .cancellationAction) { Button(\"Cancel\", role: .cancel) { … } }; ToolbarItem(placement: .confirmationAction) { Button(\"Post\") { … } } }` (prominent on iOS 26), `.keyboardShortcut(.cancelAction)` and `.keyboardShortcut(.defaultAction)` for Esc and ⌘↩; “Replying as …” is the `footer:` of the text `Section`.",
        "UX: With the keyboard up the screen opens with the post card fully visible; the list scrolls (`ScrollViewReader`, `scrollTo` the editor with `anchor: .bottom`) only when the text grows past the space left.",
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
      advanceWhen: (w) => !!w.ui.status?.text.startsWith("Reply Sent"),
      notes: [
        "UX: The counter in the bar counts down the characters left, in the label colour near the limit and past it; the footer under the text then says “12 over the limit” with only the number in red, and Post is disabled (with the strictest server named when several accounts post); Post is disabled when over. Crossing a threshold is announced to VoiceOver.",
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
        w.ui.status = { id: "r", text: "Reply Sent", accountId: "mira", view: true };
      },
      next: "Tap Close (x)",
      advanceWhen: (w) => w.ui.share === null,
      notes: [
        "UX: Back at the post with a short state line in that account’s card (“Reply Sent” with View Reply and a `checkmark`, secondary: a reply has no on/off button and leaves the screen, so it is the one success that gets words; likes, reposts and bookmarks only fill their button), a success haptic and a VoiceOver announcement; there is no toast. Replies can’t be undone from here; the server owns them (delete in the server’s own app).",
        "Q: Should View Reply open the server’s page in Safari, or the reply in FediTap’s Recent (as the mock does)?",
      ],
    },
  ],
};
