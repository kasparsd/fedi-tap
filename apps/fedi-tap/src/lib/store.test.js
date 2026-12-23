import { beforeAll, describe, expect, it, vi } from "vitest";

let forgetUnusedClient;
let withAccount;
let STORE_KEY;

beforeAll(async () => {
  // The store reads the page address when it loads.
  vi.stubGlobal("location", new URL("https://page.example/app/"));
  ({ forgetUnusedClient, withAccount, STORE_KEY } = await import("./store.js"));
  vi.unstubAllGlobals();
});

describe("forgetUnusedClient", () => {
  const removed = "https://one.example/users/me";
  const clients = () => ({ "https://one.example": {}, "https://two.example": {} });

  it("drops the app with the last account on its server", () => {
    const store = { accounts: { "https://two.example/users/me": {} }, clients: clients() };
    forgetUnusedClient(store, removed);
    expect(Object.keys(store.clients)).toEqual(["https://two.example"]);
  });

  it("keeps it while another account there needs it", () => {
    const store = { accounts: { "https://one.example/users/other": {} }, clients: clients() };
    forgetUnusedClient(store, removed);
    expect(Object.keys(store.clients)).toHaveLength(2);
  });
});

describe("withAccount", () => {
  const actor = "https://one.example/users/me";
  const backendFor = () => ({ valid: () => true });

  /** A page's storage and lock, as the browser has them: one holder of a named lock at a time. */
  function browser(account) {
    const saved = { [STORE_KEY]: JSON.stringify({ accounts: { [actor]: account }, clients: {} }) };
    let held = Promise.resolve();
    vi.stubGlobal("localStorage", {
      getItem: (key) => saved[key] ?? null,
      setItem: (key, value) => {
        saved[key] = value;
      },
    });
    vi.stubGlobal("navigator", {
      locks: {
        request: (_name, callback) => {
          const run = held.then(callback);
          held = run.catch(() => {});
          return run;
        },
      },
    });
  }

  it("runs tasks of several accounts at the same time, not one after another", async () => {
    browser({ token: "t1", expires: Date.now() / 1000 + 3600 });
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const started = [];
    const task = (name) => () => {
      started.push(name);
      return gate.then(() => name);
    };
    const first = withAccount(actor, backendFor, task("first"));
    const second = withAccount(actor, backendFor, task("second"));
    await vi.waitFor(() => expect(started).toEqual(["first", "second"]));
    release();
    expect(await Promise.all([first, second])).toEqual(["first", "second"]);
    vi.unstubAllGlobals();
  });

  it("gives the task its own copy of the account", async () => {
    browser({ token: "t1", expires: Date.now() / 1000 + 3600 });
    await withAccount(actor, backendFor, (account) => {
      account.token = "changed";
    });
    const seen = await withAccount(actor, backendFor, (account) => account.token);
    expect(seen).toBe("t1");
    vi.unstubAllGlobals();
  });

  it("says the account needs reconnecting when it was marked so", async () => {
    browser({ needsReauth: true });
    await expect(withAccount(actor, backendFor, () => "never")).rejects.toMatchObject({
      sessionEnded: true,
    });
    vi.unstubAllGlobals();
  });
});
