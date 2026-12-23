import { oauthProblem, Problem, signInProblem } from "../problem.js";
import { oauthClient, SCOPE } from "./client.js";
import { atIdentifier } from "./link.js";
import { accountFor } from "./session.js";

// The atproto front door: a handle (`alice.bsky.social`, `@alice.bsky.social`) or a DID. The handle
// is resolved to the account's own server, which signs it in with OAuth (PKCE, PAR, DPoP).

// An address that can only be a handle: a DID, or one name with a leading "@" and a dot (Fediverse
// addresses have a second "@").
const CERTAIN = /^(?:did:|@[^@\s/]+\.[^@\s/]+$)/u;

export const atprotoFlow = {
  name: "atproto",

  claims: (value, { reconnect } = {}) =>
    reconnect?.type === "atproto" || CERTAIN.test(String(value ?? "").trim()),

  /** A bare domain is a server or a handle: tried after the Fediverse has said it isn't a server. */
  maybe: (value) => atIdentifier(value) !== null,

  async begin(value, { reconnect } = {}) {
    const input = reconnect?.did ?? atIdentifier(value);
    if (!input) {
      throw new Problem("Not a Bluesky handle", "Enter a handle like alice.bsky.social.");
    }
    let redirect;
    try {
      redirect = await oauthClient().authorize(input, { scope: SCOPE });
    } catch (failure) {
      throw new Problem("Can’t sign in with this handle", "Its server didn’t answer or refused.", {
        steps: "Check the handle, or try again in a moment.",
        detail: String(failure?.message ?? failure).slice(0, 200),
      });
    }
    return { redirect, pending: { reconnect: reconnect?.did } };
  },

  async finish(params, pending) {
    if (params.has("error"))
      throw oauthProblem(params.get("error"), params.get("error_description"));
    let session;
    try {
      ({ session } = await oauthClient().initCallback(params));
    } catch (failure) {
      throw signInProblem(
        "Your server didn’t finish the sign-in.",
        String(failure?.message ?? failure).slice(0, 200),
      );
    }
    if (typeof pending.reconnect === "string" && session.sub !== pending.reconnect) {
      throw new Problem("Wrong account", "Your server signed you in as a different account.", {
        detail: `Authorized: ${session.sub}`,
      });
    }
    return accountFor(session.sub);
  },
};
