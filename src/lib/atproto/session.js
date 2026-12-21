import { Problem } from "../problem.js";
import { requestSignal } from "../signal.js";
import { oauthClient } from "./client.js";
import { profileOf } from "./read.js";

/** What Bluesky takes in a post: 300 graphemes, four images of up to a million bytes each. */
export const LIMITS = { characters: 300, images: 4, imageBytes: 1000000 };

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

/**
 * Calls the account's own server as the signed-in account. The client attaches the token and a DPoP proof
 * and renews them; a session it can no longer renew is one the person has to sign in to again, which
 * `renew` (the saved account's own way of saying so) reports.
 */
export async function xrpc(account, renew, path, init = {}) {
  let session;
  try {
    session = await oauthClient().restore(account.did);
  } catch {
    await renew();
    throw new Problem("Session ended", "Sign in again.");
  }
  const response = await session.fetchHandler(`/xrpc/${path}`, {
    ...init,
    signal: init.signal ?? requestSignal(),
  });
  if (response.status === 401) await renew();
  return response;
}
