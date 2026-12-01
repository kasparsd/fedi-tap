import { beforeAll, describe, expect, it, vi } from "vitest";

let forgetUnusedClient;

beforeAll(async () => {
  // The store reads the page address when it loads.
  vi.stubGlobal("location", new URL("https://page.example/app/"));
  ({ forgetUnusedClient } = await import("./store.js"));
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
