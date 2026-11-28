import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeFetch } from "../../test-helpers.js";

const HOME = "https://home.example";
const PAGE = "https://page.example/app/";

let signin;

function actorDocument(name) {
  const id = `${HOME}/users/${name}`;
  return {
    id,
    type: "Person",
    preferredUsername: name,
    outbox: `${id}/outbox`,
    followers: `${id}/followers`,
    endpoints: { proxyUrl: `${HOME}/proxy` },
  };
}

const token = (extra = {}) => ({
  access_token: "tok",
  refresh_token: "ref",
  expires_in: 3600,
  ...extra,
});

function serve({ result, actors = ["me", "other"] }) {
  const routes = {
    [`GET ${PAGE}client.json`]: {
      client_id: `${PAGE}client.json`,
      redirect_uris: [PAGE],
    },
    [`POST ${HOME}/oauth/token`]: result,
  };
  for (const name of actors) routes[`GET ${HOME}/users/${name}`] = actorDocument(name);
  vi.stubGlobal("fetch", fakeFetch(routes));
}

function pending(extra = {}, endpoints = {}) {
  const actor = new URL(`${HOME}/users/me`);
  return {
    endpoints: { actor: actor.href, profile: actor.href, ...endpoints },
    origin: HOME,
    profile: actor,
    tokenEndpoint: new URL(`${HOME}/oauth/token`),
    code: "code1",
    code_verifier: "verifier",
    ...extra,
  };
}

const serverOnly = { actor: HOME, profile: HOME, serverOnly: true };

beforeAll(async () => {
  vi.stubGlobal("location", new URL(PAGE));
  signin = await import("./signin.js");
});

beforeEach(() => vi.stubGlobal("location", new URL(PAGE)));
afterEach(() => vi.unstubAllGlobals());

describe("complete", () => {
  it("saves the typed account when the server names it", async () => {
    serve({ result: token({ activitypub_actor_id: `${HOME}/users/me` }) });
    expect(await signin.complete(pending())).toMatchObject({
      type: "activitypub",
      actor: `${HOME}/users/me`,
      handle: "me@home.example",
    });
  });

  it("saves whichever account of the server signed in when adding one", async () => {
    serve({ result: token({ activitypub_actor_id: `${HOME}/users/other` }) });
    expect(await signin.complete(pending())).toMatchObject({
      actor: `${HOME}/users/other`,
      handle: "other@home.example",
    });
  });

  it("refuses another server's account and, when reconnecting, another account", async () => {
    serve({ result: token({ activitypub_actor_id: "https://evil.example/users/me" }) });
    await expect(signin.complete(pending())).rejects.toThrow(
      "signed you in as a different account",
    );
    serve({ result: token({ activitypub_actor_id: `${HOME}/users/other` }) });
    await expect(signin.complete(pending({ expectActor: `${HOME}/users/me` }))).rejects.toThrow(
      "signed you in as a different account",
    );
  });

  it("finishes a sign-in that started from the server alone, from the account the token names", async () => {
    serve({ result: token({ me: `${HOME}/users/other` }) });
    expect(await signin.complete(pending({}, serverOnly))).toMatchObject({
      actor: `${HOME}/users/other`,
      handle: "other@home.example",
    });
  });

  it("needs the token to name the account when no account was typed", async () => {
    serve({ result: token() });
    await expect(signin.complete(pending({}, serverOnly))).rejects.toThrow(
      "Your server didn’t say who signed in.",
    );
  });
});
