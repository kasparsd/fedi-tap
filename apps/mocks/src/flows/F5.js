import { inExtension, inSafari, signedIn } from "./helpers.js";

/** @param {import('../model/world.svelte.js').World} w @param {boolean} sel */
function article(w, sel) {
  inSafari(w, "article");
  w.ui.selection = sel;
}

/** @type {import('./index.js').Flow} */
export default {
  id: "F5",
  title: "Share an article that isn’t a Fediverse post",
  group: "Share sheet",
  devices: ["iphone", "ipad", "mac"],
  summary: "Write a post with this link: selected text becomes a quote, the author’s fediverse:creator is offered as a mention.",
  base(w) {
    signedIn(w);
  },
  steps: [
    {
      id: "select",
      title: "Selected text in Safari",
      set: (w) => article(w, true),
      next: "Tap Share",
      advanceWhen: (w) => w.ui.share === "system",
      notes: [
        "UX: The extension gets the page URL and the selected text (`NSExtensionItem.attributedContentText`).",
        "SwiftUI: activation rule: `NSExtensionActivationSupportsWebURLWithMaxCount` + `NSExtensionActivationSupportsText`.",
      ],
    },
    {
      id: "share",
      title: "Choose FediTap",
      set: (w) => {
        article(w, true);
        w.ui.share = "system";
      },
      next: "Tap FediTap",
      advanceWhen: (w) => w.ui.share === "ext",
      notes: ["UX: Same entry as for a post: the person doesn’t choose a mode. FediTap decides from what the link is."],
    },
    {
      id: "compose",
      title: "Write a post with this link",
      set: (w) => {
        article(w, true);
        inExtension(w, "article");
      },
      next: "Tap Mention @priya@social.example",
      advanceWhen: (w) => w.extDraft.text.includes("@priya@social.example"),
      notes: [
        "UX: No post exists to react to, so the composer opens straight away with the link as a card and the selection as a quote (removable).",
        "UX: The page names its author with `<meta name=\"fediverse:creator\">`; FediTap offers a one-tap mention, never adds it silently.",
        "SwiftUI: `LinkPresentation` (`LPMetadataProvider`) for the card; the selection becomes a quote block above the card.",
        "UX: Decided: a shared selection is posted as a quote in text (the selection in quotation marks, then the link). Native quote posts are a later composer follow-up.",
      ],
    },
    {
      id: "mention",
      title: "Mention added",
      set: (w) => {
        article(w, true);
        inExtension(w, "article");
        w.extDraft.text = "@priya@social.example this is worth a read: ";
        w.extDraft.mention = "";
      },
      next: "Finish your comment, then tap Post",
      advanceWhen: (w) => !!w.ui.toast?.text.startsWith("Posted"),
      notes: [
        "UX: The link is added to the end of the post when it is sent, so the text can be edited freely.",
        "UX: The counter includes the link (23 characters on Mastodon-API servers, its full length elsewhere) and the quote.",
      ],
    },
    {
      id: "posted",
      title: "Posted",
      set: (w) => {
        article(w, true);
        inExtension(w, "article");
        w.ui.extView = "target";
        w.ui.toast = { id: "p", text: `Posted as ${w.full(w.active)}` };
      },
      next: "Tap Done",
      advanceWhen: (w) => w.ui.share === null,
      notes: ["UX: After posting, the sheet shows a quiet confirmation; with no post to react to, the body is the link card."],
    },
    {
      id: "no-selection",
      title: "Without a selection",
      set: (w) => {
        article(w, false);
        inExtension(w, "article");
      },
      next: "(same composer, no quote)",
      notes: ["UX: No selected text, no quote block. Everything else is identical."],
    },
  ],
};
