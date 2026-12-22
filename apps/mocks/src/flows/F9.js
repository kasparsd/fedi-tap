import { inApp, inExtension } from "./helpers.js";

/** @param {import('../model/world.svelte.js').World} w */
function newDevice(w) {
  w.connected.iphone = ["mira", "lumen"];
  w.connected[w.device] = [];
  w.accounts = w.accounts.filter((a) => a.id !== "mira-tiny");
}

/** @type {import('./index.js').Flow} */
export default {
  id: "F9",
  title: "A new device",
  group: "Accounts",
  devices: ["ipad", "mac"],
  summary: "Accounts arrive from iCloud; Connect on this iPad (or Mac) with one tap.",
  base(w) {
    newDevice(w);
    w.ui.host = "feditap";
  },
  steps: [
    {
      id: "icloud",
      title: "Accounts from iCloud",
      set: (w) => {
        inApp(w, "accounts");
      },
      next: "Tap Connect next to @mira (on the Mac: select it, then Connect on This Mac…)",
      advanceWhen: (w) => !!w.ui.auth,
      notes: [
        "UX: The list of accounts syncs, tokens never do (refresh tokens rotate; two devices would invalidate each other). So the new device knows who you are but must be connected once.",
        "UX: The list has one Add control (the toolbar plus); accounts that arrived from iCloud say “Connect” on their row, and their page says the device: “Connect on This iPad…” / “Connect on This Mac…”. Accounts are inside Settings (the Mac: the Accounts pane of the Settings window).",
        "SwiftUI: `NSUbiquitousKeyValueStore` (account list only); observe `didChangeExternallyNotification`.",
      ],
    },
    {
      id: "alert",
      title: "System sign-in alert",
      set: (w) => {
        inApp(w, "accounts");
        w.ui.auth = { stage: "alert", host: "social.example", accountId: "mira" };
      },
      next: "Tap Continue",
      advanceWhen: (w) => w.ui.auth?.stage === "browser",
      notes: ["UX: Same system alert as F1; the handle is already known, so the server isn’t asked for again."],
    },
    {
      id: "consent",
      title: "Approve on the server",
      set: (w) => {
        inApp(w, "accounts");
        w.ui.auth = { stage: "browser", host: "social.example", accountId: "mira" };
      },
      next: "Tap Authorize",
      advanceWhen: (w) => !w.ui.auth,
      notes: [
        "UX: A new device has no server session in its Safari yet, so the server’s own sign-in page may appear first (password manager, passkey).",
        "Risk: Each device is its own authorised app on the server; revoking one doesn’t affect the others.",
      ],
    },
    {
      id: "connected",
      title: "Connected on this device",
      set: (w) => {
        w.signInOnDevice(["mira"]);
        inApp(w, "accounts");
      },
      next: "Connect the second account the same way",
      notes: ["UX: @mira moves to “On this device”; @lumen still shows Connect. No need to connect everything at once."],
    },
    {
      id: "share",
      title: "Ready in the Share sheet",
      set: (w) => {
        w.signInOnDevice(["mira"]);
        inExtension(w, "post");
      },
      next: "(the Share card works on this device)",
      notes: ["UX: The app and the Share card read the same Keychain item, so connecting once in the app is enough."],
    },
    {
      id: "sync-off",
      title: "iCloud sync off",
      set: (w) => {
        w.sync = false;
        inApp(w, "settings");
      },
      next: "(accounts stay on each device)",
      notes: [
        "UX: With sync off the list stays on this device; turning it on later merges by handle@server.",
        "UX: Decided: iCloud sync is on by default. The synced list holds handles, servers and avatar URLs only; no tokens.",
      ],
    },
  ],
};
