import { readJson } from "../http.js";
import { requestSignal } from "../signal.js";
import { httpsUrl } from "../url.js";
import { PLC_DIRECTORY } from "./config.js";

/** The server that holds a DID's repository, from its document in the directory (or at the site, for `did:web`). */
export async function serverOf(did) {
  const address = did.startsWith("did:web:")
    ? new URL(`https://${did.slice(8)}/.well-known/did.json`)
    : new URL(`./${did}`, PLC_DIRECTORY);
  const response = await fetch(address, { credentials: "omit", signal: requestSignal() });
  const document = response.ok ? await readJson(response, 200000) : null;
  const service = document?.service?.find?.(
    (entry) => entry?.id?.endsWith("#atproto_pds") && entry.type === "AtprotoPersonalDataServer",
  );
  return httpsUrl(service?.serviceEndpoint);
}
