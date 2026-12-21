import { activitypub } from "../activitypub/index.js";
import { findActor, findInstance, findIntents } from "../discovery.js";
import { mastodon } from "../mastodon/index.js";
import { oauthProblem, Problem, signInProblem, unsupportedServer } from "../problem.js";
import { stamp } from "../refresh.js";
import { base64url, randomString } from "../token.js";
import { homeEndpoint, httpsUrl, instanceOrigin, parseHandle } from "../url.js";

// The Fediverse's front door: a server (`example.com`), an address (`@you@example.com`) or a profile link,
// then OAuth with a code and PKCE against whichever API the server has. The first backend that recognizes
// the server signs in; the order matters, because a WordPress site with a Mastodon API plugin answers both
// and ActivityPub must win.
const BACKENDS = [activitypub, mastodon];

const backendOf = (type) => BACKENDS.find((backend) => backend.type === type);

/** Which kind of server holds this profile: the first backend that recognizes it. */
export async function detect(found) {
  for (const backend of BACKENDS) {
    if (await backend.detects(found)) return backend;
  }
  throw unsupportedServer("No ActivityPub API or Mastodon API answered.");
}

export const fediverse = {
  name: "fediverse",

  /** A server, an address or a link: this is certainly the Fediverse. */
  claims: (value, { profileLinkOnly } = {}) =>
    Boolean(profileLinkOnly || instanceOrigin(value) || parseHandle(value) || httpsUrl(value)),

  /** Anything else might still be an address its own API can find. */
  maybe: () => true,

  /**
   * Finds the server and its kind and builds the authorization address. `value` is a server, an address or
   * a profile link. `reconnect` means the same account must sign in again.
   */
  async begin(value, { profileLinkOnly, reconnect } = {}) {
    // A server named by itself needs no account: the server asks who is signing in.
    const server = profileLinkOnly ? null : instanceOrigin(value);
    const found = server ? findInstance(server) : await findActor(value, { profileLinkOnly });
    // Neither API answering from a server name alone: the person can still give an address.
    const backend = await detect(found).catch((failure) => {
      if (!server) throw failure;
      throw new Problem(
        "Can’t connect with just the server",
        "Neither of its APIs answered without an account.",
        {
          steps: "Enter your full address, like @you@host, or use a profile link.",
          detail: failure.detail,
          offerProfileLink: true,
        },
      );
    });
    const { endpoints, client } = await backend.prepare(found);
    const state = randomString();
    const code_verifier = randomString();
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code_verifier));
    const redirect = new URL(endpoints.authorize);
    const params = {
      ...client,
      response_type: "code",
      state,
      code_challenge: base64url(new Uint8Array(digest)),
      code_challenge_method: "S256",
    };
    for (const [name, param] of Object.entries(params)) redirect.searchParams.set(name, param);
    return {
      redirect,
      pending: {
        type: backend.type,
        state,
        code_verifier,
        endpoints,
        reconnect: reconnect ? found.id.href : undefined,
      },
    };
  },

  /** Finishes sign-in from the callback parameters and returns the account to save. */
  async finish(params, pending) {
    const states = params.getAll("state");
    if (!pending?.state || states.length !== 1 || states[0] !== pending.state) {
      throw signInProblem("This isn’t the sign-in you started in this tab.");
    }
    if (params.has("error"))
      throw oauthProblem(params.get("error"), params.get("error_description"));
    const codes = params.getAll("code");
    const { endpoints, code_verifier } = pending;
    const backend = backendOf(pending.type);
    const origin = httpsUrl(endpoints?.actor)?.origin;
    const profile = httpsUrl(endpoints?.profile);
    const tokenEndpoint = homeEndpoint(endpoints?.token, origin);
    if (
      !backend ||
      codes.length !== 1 ||
      !codes[0] ||
      !profile ||
      profile.origin !== origin ||
      !tokenEndpoint ||
      !homeEndpoint(endpoints.authorize, origin) ||
      !code_verifier
    ) {
      throw signInProblem("Your server returned an incomplete sign-in.");
    }
    const issuers = params.getAll("iss");
    if (
      (endpoints.requireIssuer || issuers.length) &&
      (issuers.length !== 1 || issuers[0] !== (endpoints.issuer ?? origin))
    ) {
      throw signInProblem(
        "The response didn’t come from your server’s OAuth issuer.",
        `iss: ${issuers.join(", ").slice(0, 200)}`,
      );
    }

    const account = await backend.complete({
      endpoints,
      origin,
      profile,
      tokenEndpoint,
      code: codes[0],
      code_verifier,
      expectActor: typeof pending.reconnect === "string" ? pending.reconnect : undefined,
    });
    const intents = await findIntents(account.handle, origin);
    if (intents) {
      if (Object.keys(intents).length) account.intents = intents;
      account.refreshed = stamp();
    }
    return account;
  },
};
