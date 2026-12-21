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
      next: "Tap Reply",
      advanceWhen: (w) => w.ui.extView === "reply",
      notes: [
        "UX: Reply is an action like the others; it opens the composer in the same sheet instead of leaving.",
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
        "UX: “Replying as @mira@social.example”, no From row: a reply comes from the one account that can see the post.",
        "UX: The author’s handle is prefilled; the original post is quoted above for context.",
        "SwiftUI: `TextEditor` with `.focused($focus)`; sheet `presentationDetents([.large])` so the keyboard doesn’t cover Post.",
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
      advanceWhen: (w) => !!w.ui.toast?.text.startsWith("Replied"),
      notes: [
        "UX: The counter (“n of 500”) turns orange near the limit and red past it; Post is disabled when over.",
        "UX: Visibility and language default from Settings (F14); changing them affects this post only.",
        "SwiftUI: `Picker(…).pickerStyle(.menu)`; a `Menu` on the Mac. The counter is a `Text` bound to `text.count`.",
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
        "UX: The text stays; the error says what happened and what is safe (“Your post is kept.”). No alert dialog, no lost words.",
        "UX: If the person closes the sheet, the text goes to the shared outbox and the app lists it in Recent.",
        "SwiftUI: inline error `Label`, announced with `AccessibilityNotification.Announcement`.",
      ],
    },
    {
      id: "replied",
      title: "Replied",
      set: (w) => {
        inExtension(w, "post");
        w.ui.toast = { id: "r", text: `Replied as ${w.full(w.active)}` };
      },
      next: "Tap Done",
      advanceWhen: (w) => w.ui.share === null,
      notes: [
        "UX: Back at the post with a status. Replies can’t be undone from here; the server owns them (delete in the server’s own app).",
        "Q: Offer “View reply” opening the server’s page in Safari?",
      ],
    },
  ],
};
