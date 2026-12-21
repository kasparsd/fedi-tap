import { signedIn } from "./helpers.js";

const THREE = ["mira", "lumen", "mira-tiny"];

/** @param {import('../model/world.svelte.js').World} w */
function composer(w) {
  w.signInOnDevice(THREE);
  w.activeId = "mira";
  w.ui.host = "photos";
  w.ui.photosSelected = [3, 4];
  w.ui.shareTarget = "photos";
  w.ui.share = "ext";
  w.openPhotos([3, 4]);
  w.extDraft.text = "Two from the harbour trail this morning.";
  w.extDraft.images.forEach((img, i) => (img.alt = ["Fog over the bay.", "The lighthouse at sunrise."][i]));
}

/** @param {import('../model/world.svelte.js').World} w */
function chosen(w) {
  composer(w);
  w.extDraft.from = [...THREE];
  w.extDraft.results = null;
}

/** @type {import('./index.js').Flow} */
export default {
  id: "F15",
  title: "Post to several accounts",
  group: "Accounts",
  devices: ["iphone", "ipad", "mac"],
  summary: "Share a photo, choose two or three accounts, one can’t take images, per-account results with one failure, retry.",
  base(w) {
    signedIn(w, THREE);
  },
  steps: [
    {
      id: "one-account",
      title: "Starts with one account",
      set: composer,
      next: "Tap the From row",
      advanceWhen: (w) => w.ui.fromOpen,
      notes: [
        "UX: Posting to several accounts is a choice inside the composer, not a mode. The From row is one line like Mail’s (label left, value right: “@mira@social.example”, later “3 Accounts”); it appears only in a new post with two or more accounts and starts with the current account only; it is not remembered between posts.",
        "UX: Reactions stay one account, one tap; only posting can go to several.",
        "SwiftUI: `LabeledContent(\"From\") { Text(summary) }` in a `NavigationLink` pushing “Post From”, a `List(accounts, selection:)` with checkmarks; for one-tap use a `Menu` with `Toggle` items and `.menuActionDismissBehavior(.disabled)` (verify).",
      ],
    },
    {
      id: "choose",
      title: "Choose accounts",
      set: (w) => {
        composer(w);
        w.ui.fromOpen = true;
      },
      next: "Tap @lumen and @mira@tiny.example, then go Back",
      advanceWhen: (w) => w.fromIds(w.extDraft).length === 3,
      notes: [
        "UX: “Post From” is a pushed screen: multi-select with checkmarks; “No images” is said right in the row for accounts that can’t take them, and the footer says what won’t go where (“Images won’t go to blog.example.”).",
        "UX: The last selected account can’t be removed: a post always has a sender.",
      ],
    },
    {
      id: "rules",
      title: "The strictest rules",
      set: (w) => {
        chosen(w);
      },
      next: "Tap the From row to drop blog.example, or tap Post",
      advanceTo: "results",
      advanceWhen: (w) => !!w.extDraft.results || w.ui.fromOpen,
      notes: [
        "UX: One text for all. The characters left in the keyboard bar use the smallest limit and name the server on hover and to VoiceOver (“on social.example”).",
        "UX: A feature a chosen account lacks is said in a footnote under the From row (“Images won’t go to blog.example.”) and in the footer of Post From, where the account can be unchecked. Posting anyway sends that account the text only.",
        "UX: Visibility lists only what every chosen account supports (here: Public and Quiet public are not both available everywhere).",
        "UX: Decided: posting anyway sends text only to the account that can’t take images, and its result says “Posted without images”. The footnote under the From row says so first.",
      ],
    },
    {
      id: "sending",
      title: "Sending",
      set: (w) => {
        chosen(w);
        w.extDraft.sending = true;
        w.extDraft.stage = "Uploading images…";
        w.extDraft.results = THREE.map((id) => ({ accountId: id, state: "sending" }));
      },
      next: "Wait a moment",
      notes: ["UX: The sheet stays open and shows each account’s progress. Closing early follows F6’s outbox rule."],
    },
    {
      id: "results",
      title: "Results per account",
      set: (w) => {
        chosen(w);
        w.down = ["tiny.example"];
        w.extDraft.results = [
          { accountId: "mira", state: "posted", message: "" },
          { accountId: "lumen", state: "posted", message: "", note: "Posted without images" },
          { accountId: "mira-tiny", state: "failed", message: "tiny.example didn’t answer." },
        ];
      },
      next: "Tap Retry on @mira@tiny.example",
      advanceWhen: (w) => !w.extDraft.results?.some((r) => r.state === "failed") || w.extDraft.results?.some((r) => r.accountId === "mira-tiny" && r.state === "sending") === true,
      notes: [
        "UX: A list of the accounts: Posted (and View post) or Failed with Retry. Nothing is hidden, nothing is retried silently.",
        "UX: A partial failure keeps the draft for the failed accounts only.",
        "SwiftUI: results are a `List` with `ProgressView`, a `Label(\"Posted\")` or a `Button(\"Retry\")` per row.",
      ],
    },
    {
      id: "retried",
      title: "After Retry",
      set: (w) => {
        chosen(w);
        w.extDraft.results = [
          { accountId: "mira", state: "posted", message: "" },
          { accountId: "lumen", state: "posted", message: "", note: "Posted without images" },
          { accountId: "mira-tiny", state: "posted", message: "" },
        ];
      },
      next: "Tap Done",
      advanceWhen: (w) => w.ui.extView === "target",
      notes: ["UX: With results to acknowledge, one Done (prominent, trailing) takes the Cancel and Post row’s place below the results, not in the navigation bar. Done clears the draft; the three posts show in Recent in the app."],
    },
    {
      id: "partial",
      title: "Done with a failure",
      set: (w) => {
        chosen(w);
        w.extDraft.from = ["mira-tiny"];
        w.ui.share = "ext";
        w.ui.extView = "target";
        w.ui.shareTarget = "photos";
        w.ui.status = { id: "k", text: "Draft kept for tiny.example" };
      },
      next: "(open the app to finish it)",
      notes: [
        "UX: Leaving with a failed account keeps a draft for that account only, in the app’s Drafts, never for those that succeeded.",
      ],
    },
  ],
};
