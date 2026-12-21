import { BrowserOAuthClient } from "@atproto/oauth-client-browser";
import { pageAddress } from "../token.js";
import { APPVIEW, PLC_DIRECTORY } from "./config.js";

/** What an account may do: sign in as itself, and read and write the records of its own repository. */
export const SCOPE = "atproto transition:generic";

/** The client's own description, which `public/client-metadata.json` publishes at the page's address. */
export function clientMetadata() {
  const page = pageAddress();
  return {
    client_id: new URL("client-metadata.json", page).href,
    client_name: "⁂tap",
    client_uri: page.href,
    redirect_uris: [page.href],
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    scope: SCOPE,
    token_endpoint_auth_method: "none",
    application_type: "web",
    dpop_bound_access_tokens: true,
  };
}

let client = null;

/**
 * The page's OAuth client: it finds a handle's server, signs in with PKCE, PAR and DPoP, and keeps each
 * session's key (never readable by the page) and tokens in the browser's database, renewing them itself.
 */
export function oauthClient() {
  client ??= new BrowserOAuthClient({
    clientMetadata: clientMetadata(),
    // The handle is looked up at the AppView; every other address comes from the account's own server.
    handleResolver: APPVIEW,
    plcDirectoryUrl: PLC_DIRECTORY,
    responseMode: "query",
  });
  return client;
}
