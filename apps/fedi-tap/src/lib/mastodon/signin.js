import { photoUrl } from "../accounts.js";
import { oauthEndpoints } from "../discovery.js";
import { readJson } from "../http.js";
import { Problem, signInProblem } from "../problem.js";
import { readStore, saveStore, useStore } from "../store.js";
import { accessCredentials, exchange, pageAddress, requestToken } from "../token.js";
import { homeEndpoint, httpsUrl, parseHandle } from "../url.js";
import { call } from "./api.js";
import { readLimits } from "./discovery.js";

export const GRANULAR_SCOPE =
  "read:accounts read:search write:favourites write:statuses write:follows write:bookmarks write:media";
export const BROAD_SCOPE = "read write follow";

/** Granular scopes when the server lists them all (or lists nothing), else the broad ones. */
export function chooseScope(metadata) {
  const supported = metadata?.scopes_supported;
  if (!Array.isArray(supported)) return GRANULAR_SCOPE;
  return GRANULAR_SCOPE.split(" ").every((scope) => supported.includes(scope))
    ? GRANULAR_SCOPE
    : BROAD_SCOPE;
}

/** True when the granted scopes include `wanted`, directly or through its parent (`read`, `write`). */
export function covers(granted, wanted) {
  const has = (scope) => granted.includes(scope);
  return (
    has(wanted) ||
    has(wanted.split(":")[0]) ||
    (wanted === "write:follows" && has("follow")) ||
    (wanted === "follow" && has("follow"))
  );
}

async function register(endpoint, page, scope) {
  const attempt = (scopes) =>
    requestToken(endpoint, {
      client_name: "FediTap",
      redirect_uris: page,
      scopes,
      website: page,
    });
  let used = scope;
  let { response, result } = await attempt(used);
  // An older or stricter server may not know the granular scopes.
  if (!response.ok && used === GRANULAR_SCOPE && response.status >= 400 && response.status < 500) {
    used = BROAD_SCOPE;
    ({ response, result } = await attempt(used));
  }
  if (
    !response.ok ||
    typeof result?.client_id !== "string" ||
    typeof result?.client_secret !== "string"
  ) {
    throw new Problem("Couldn’t register with your server", "Your server didn’t accept FediTap.", {
      steps: "Try again in a moment. If it keeps happening, ask the server administrator.",
      detail: `HTTP ${response.status}`,
    });
  }
  return {
    client_id: result.client_id,
    client_secret: result.client_secret,
    redirect_uri: page,
    scope: used,
  };
}

/**
 * Whether the server says it no longer knows a saved app, asked by requesting a token for the app alone.
 * A server that forgot it would otherwise refuse the sign-in on its own page, where this one never hears of
 * it, every time. Only that exact answer counts: a server that is offline, slow or says anything else keeps
 * the registration.
 */
async function forgotten(tokenAddress, client) {
  try {
    const { result } = await requestToken(tokenAddress, {
      grant_type: "client_credentials",
      client_id: client.client_id,
      client_secret: client.client_secret,
      redirect_uri: client.redirect_uri,
      // One of the registered scopes, the least that has to be asked for.
      scope: client.scope.split(" ")[0],
    });
    return result?.error === "invalid_client";
  } catch {
    return false;
  }
}

/**
 * The app registered on this server for this page: reused when it fits and the server still knows it, else
 * registered anew.
 */
function appFor(origin, { registration, token }, page, scope) {
  return useStore(async (store) => {
    const known = store.clients[origin];
    const fits = known?.redirect_uri === page && known.scope === scope;
    if (fits && !(await forgotten(token, known))) return known;
    const client = await register(registration, page, scope);
    store.clients[origin] = client;
    saveStore(store);
    return client;
  });
}

/** What the authorization request needs from this server: its addresses and a registered app. */
export async function prepare({ id, profile, webfinger }) {
  const origin = id.origin;
  const { endpoints, metadata } = await oauthEndpoints(origin, {
    fallback: { authorize: `${origin}/oauth/authorize`, token: `${origin}/oauth/token` },
  });
  const registration =
    homeEndpoint(metadata?.registration_endpoint, origin)?.href ?? `${origin}/api/v1/apps`;
  const page = pageAddress().href;
  const addresses = { registration, token: endpoints.token };
  const client = await appFor(origin, addresses, page, chooseScope(metadata));
  return {
    endpoints: {
      ...endpoints,
      profile: profile.href,
      actor: id.href,
      webfinger: webfinger?.href,
      client_id: client.client_id,
      scope: client.scope,
    },
    client: { client_id: client.client_id, redirect_uri: page, scope: client.scope },
  };
}

const accountUri = (profile) => httpsUrl(profile?.uri ?? profile?.url)?.href;

/** The signed-in account as its server describes it, or null. */
async function ownProfile(account, options) {
  const response = await call(account, "/api/v1/accounts/verify_credentials", options);
  return response.ok ? readJson(response, 20000) : null;
}

const VISIBLE = ["public", "unlisted", "private", "direct"];

/** The account's own default for new posts, or undefined when the server doesn't say. */
const privacyOf = (profile) =>
  VISIBLE.includes(profile?.source?.privacy) ? profile.source.privacy : undefined;

/** What the account sets on its server that new posts start from, read with the saved token. */
export async function preferences(account, signal) {
  const profile = await ownProfile(account, { signal });
  if (accountUri(profile) !== account.actor) throw new Error("No profile for this account.");
  return { visibility: privacyOf(profile), limits: await readLimits(account.api, signal) };
}

/** The address of the account's photo now. It uses the saved token and never renews it. */
export async function photo(account, signal) {
  const profile = await ownProfile(account, { signal });
  if (accountUri(profile) !== account.actor) throw new Error("No profile for this account.");
  return photoUrl(profile.avatar_static);
}

/** Exchanges the code, checks who signed in and returns the account to save. */
export async function complete({
  endpoints,
  origin,
  tokenEndpoint,
  code,
  code_verifier,
  expectActor,
}) {
  // The secret stays in the saved data, never in the tab's sign-in record.
  const client = readStore().clients[origin];
  if (!client?.client_secret || client.client_id !== endpoints.client_id) {
    throw signInProblem("FediTap isn’t registered on your server.");
  }
  const result = await exchange(tokenEndpoint, {
    client_id: client.client_id,
    client_secret: client.client_secret,
    redirect_uri: client.redirect_uri,
    code,
    code_verifier,
  });
  const wanted = String(endpoints.scope ?? "")
    .split(" ")
    .filter(Boolean);
  if (typeof result.scope === "string") {
    const granted = result.scope.split(" ");
    const missing = wanted.filter((scope) => !covers(granted, scope));
    if (missing.length) {
      throw new Problem(
        "Sign-in needs more access",
        "Your server allowed less than FediTap asked.",
        {
          steps: "Try again and approve every permission.",
          detail: `Missing: ${missing.join(" ")}`.slice(0, 300),
        },
      );
    }
  }
  const credentials = accessCredentials(result);
  if (!credentials) throw signInProblem("Your server sent no access token.");

  const profile = await ownProfile({ api: origin, token: credentials.token });
  const uri = accountUri(profile);
  if (!uri) throw signInProblem("Your server didn’t say who signed in.");
  // Whoever the server signed in is saved, if it lives on this server; a reconnect needs the same one.
  if (uri !== (expectActor ?? uri) || new URL(uri).origin !== origin) {
    throw new Problem("Wrong account", "Your server signed you in as a different account.", {
      detail: `Authorized: ${uri.slice(0, 200)}`,
    });
  }
  const id = new URL(uri);
  const typed = uri === endpoints.actor;
  const handle =
    (typed && parseHandle(httpsUrl(endpoints.webfinger)?.searchParams.get("resource"))?.handle) ||
    parseHandle(`${profile.username || ""}@${id.hostname}`)?.handle;
  if (!handle) throw signInProblem("Your profile has no handle. Check it on your server.");
  return {
    type: "mastodon",
    handle,
    actor: id.href,
    avatar: photoUrl(profile.avatar_static),
    visibility: privacyOf(profile),
    limits: await readLimits(origin),
    api: origin,
    ...credentials,
    token_endpoint: tokenEndpoint.href,
    client_id: client.client_id,
  };
}
