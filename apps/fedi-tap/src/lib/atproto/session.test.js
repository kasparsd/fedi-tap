import { TokenRefreshError } from "@atproto/oauth-client-browser";
import { describe, expect, it, vi } from "vitest";
import { xrpc } from "./session.js";

let restore;
vi.mock("./client.js", () => ({ oauthClient: () => ({ restore: (...args) => restore(...args) }) }));

const account = { did: "did:plc:me" };
const gone = () => new TokenRefreshError("did:plc:me", "revoked");
const answering = (status) => async () => ({
  fetchHandler: async () => new Response("", { status }),
});

describe("xrpc", () => {
  it("keeps the account when its session can't be renewed for now", async () => {
    restore = async () => {
      throw new TypeError("Failed to fetch");
    };
    const renew = vi.fn();
    await expect(xrpc(account, renew, "x")).rejects.toThrow("Check your connection");
    expect(renew).not.toHaveBeenCalled();
  });

  it("asks to sign in again when the session is over", async () => {
    restore = async () => {
      throw gone();
    };
    const renew = vi.fn();
    await expect(xrpc(account, renew, "x")).rejects.toThrow("Sign in again");
    expect(renew).toHaveBeenCalled();
  });

  it("takes a 401 for the end only when the session is no longer kept", async () => {
    restore = answering(401);
    const renew = vi.fn();
    expect((await xrpc(account, renew, "x")).status).toBe(401);
    expect(renew).not.toHaveBeenCalled();

    restore = async (_did, refresh) => {
      if (refresh === false) throw gone();
      return answering(401)();
    };
    await expect(xrpc(account, renew, "x")).rejects.toThrow("Sign in again");
  });
});
