import {
  AuthMethodUnsatisfiableError,
  TokenInvalidError,
  TokenRefreshError,
  TokenRevokedError,
} from "@atproto/oauth-client-browser";
import { Problem } from "../problem.js";
import { requestSignal } from "../signal.js";
import { oauthClient } from "./client.js";
import { LIMITS } from "./config.js";
import { profileOf } from "./read.js";

/** The page that stands for an account: its key in the saved accounts, an HTTPS address like every other kind's. */
export const actorKey = (did) => `https://bsky.app/profile/${did}`;

/** The account to save for a DID that has signed in: who it is, as the public AppView describes it. */
export async function accountFor(did) {
  const profile = await profileOf(did);
  return {
    type: "atproto",
    did,
    actor: actorKey(did),
    handle: profile.handle && profile.handle !== "handle.invalid" ? profile.handle : did,
    limits: LIMITS,
    ...(profile.avatar && { avatar: profile.avatar }),
  };
}

/** The library's ways of saying a session is over. Anything else (no network, a server down) may pass. */
const SESSION_GONE = [
  AuthMethodUnsatisfiableError,
  TokenInvalidError,
  TokenRefreshError,
  TokenRevokedError,
];
const isGone = (error) => SESSION_GONE.some((kind) => error instanceof kind);

async function reconnect(renew) {
  await renew();
  throw new Problem("Session ended", "Sign in again.");
}

/**
 * Calls the account's own server as the signed-in account. The client attaches the token and a DPoP proof
 * and renews them; a session it can no longer renew is one the person has to sign in to again, which
 * `renew` (the saved account's own way of saying so) reports.
 */
export async function xrpc(account, renew, path, init = {}) {
  let session;
  try {
    session = await oauthClient().restore(account.did);
  } catch (error) {
    if (isGone(error)) await reconnect(renew);
    throw new Problem("Couldn’t reach your server", "Check your connection and try again.", {
      detail: String(error?.message ?? error),
    });
  }
  let response;
  try {
    response = await session.fetchHandler(`/xrpc/${path}`, {
      ...init,
      signal: init.signal ?? requestSignal(),
    });
  } catch (error) {
    if (isGone(error)) await reconnect(renew);
    throw error;
  }
  if (response.status === 401) {
    // A 401 may also follow a renewal that couldn't get through, so ask whether the session is still kept.
    try {
      await oauthClient().restore(account.did, false);
    } catch (error) {
      if (isGone(error)) await reconnect(renew);
    }
  }
  return response;
}

/** Ends the account's session, at its server and in this browser. */
export async function forget(account) {
  await oauthClient().revoke(account.did);
}
