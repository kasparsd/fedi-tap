import { photoUrl } from "../accounts.js";
import { SCOPE } from "../constants.js";
import { fetchActor, oauthEndpoints } from "../discovery.js";
import { Problem, signInProblem } from "../problem.js";
import { clientIdentity, exchange, renewableCredentials } from "../token.js";
import { httpsUrl, parseHandle } from "../url.js";
import { actorSettings } from "./discovery.js";

/**
 * What the authorization request needs from this server, found from the profile. A server named
 * without an account has no actor: its addresses come from its OAuth metadata alone and the account is
 * whoever the token response names.
 */
export async function prepare({ actor, id, profile, webfinger, serverOnly }) {
  if (!serverOnly) actorSettings(actor, id.origin);
  const { endpoints } = await oauthEndpoints(
    id.origin,
    serverOnly
      ? {}
      : {
          named: {
            authorize: actor.endpoints?.oauthAuthorizationEndpoint,
            token: actor.endpoints?.oauthTokenEndpoint,
          },
        },
  );
  const client = await clientIdentity();
  return {
    endpoints: {
      ...endpoints,
      profile: profile.href,
      actor: id.href,
      webfinger: webfinger?.href,
      ...(serverOnly && { serverOnly: true }),
    },
    client: { ...client, scope: SCOPE },
  };
}

/** The address of the account's photo now, from its public profile. */
export async function photo(account, signal) {
  const { actor, id } = await fetchActor(new URL(account.actor), { signal });
  if (id.href !== account.actor) throw new Error("The profile is another account’s.");
  return photoUrl(actor.icon);
}

/** Exchanges the code and returns the account to save: whichever account of this server signed in. */
export async function complete({
  endpoints,
  origin,
  profile,
  tokenEndpoint,
  code,
  code_verifier,
  expectActor,
}) {
  const client = await clientIdentity();
  const typed = endpoints.serverOnly ? null : await fetchActor(profile);
  if (typed && typed.id.href !== endpoints.actor) {
    throw signInProblem("The profile changed during sign-in.");
  }
  const result = await exchange(tokenEndpoint, { ...client, code, code_verifier });
  const named = result.activitypub_actor_id ?? result.me;
  const signedAs = named == null ? typed?.id : httpsUrl(named);
  if (!signedAs) throw signInProblem("Your server didn’t say who signed in.");
  // A reconnect needs the same account; adding one takes any account on this server.
  if (signedAs.origin !== origin || (expectActor !== undefined && signedAs.href !== expectActor)) {
    throw new Problem("Wrong account", "Your server signed you in as a different account.", {
      detail: `Authorized: ${String(named).slice(0, 200)}`,
    });
  }
  const same = signedAs.href === typed?.id.href;
  const { actor, id } = same ? typed : await fetchActor(signedAs);
  if (id.href !== signedAs.href) throw signInProblem("The profile changed during sign-in.");
  const fields = actorSettings(actor, origin);
  const handle =
    parseHandle(actor.webfinger)?.handle ||
    (same && parseHandle(httpsUrl(endpoints.webfinger)?.searchParams.get("resource"))?.handle) ||
    parseHandle(`${actor.preferredUsername || ""}@${id.hostname}`)?.handle;
  if (!handle) throw signInProblem("Your profile has no handle. Check it on your server.");

  const credentials = renewableCredentials(result);
  if (!credentials) {
    throw signInProblem(
      "Your server sent no renewable token.",
      "Update your ActivityPub plugin or server.",
    );
  }
  return {
    type: "activitypub",
    handle,
    actor: id.href,
    avatar: photoUrl(actor.icon),
    ...fields,
    ...credentials,
    token_endpoint: tokenEndpoint.href,
    client_id: client.client_id,
  };
}
