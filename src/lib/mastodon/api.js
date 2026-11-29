import { readJson } from "../http.js";
import { networkProblem, Problem, refused } from "../problem.js";
import { requestSignal } from "../signal.js";

async function send(
  account,
  path,
  { method = "GET", form, body, headers, signal, timeout = 20000, uploading = false } = {},
) {
  try {
    return await fetch(new URL(path, account.api), {
      method,
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      headers: { Authorization: `Bearer ${account.token}`, Accept: "application/json", ...headers },
      // `body` is a FormData for an upload: the browser sets its content type, with the boundary.
      body: body ?? (form ? new URLSearchParams(form) : undefined),
      // Reads (opening a link) can be cancelled; writes never are, as they may already have gone through.
      signal: signal ?? (method === "GET" ? requestSignal() : AbortSignal.timeout(timeout)),
    });
  } catch (error) {
    // A file that didn't arrive creates nothing, so only the post itself may have gone through.
    throw networkProblem(error, { sent: method !== "GET" && !uploading });
  }
}

/**
 * Calls the account's server with its bearer token. A 401 renews the token once (when `renew` is
 * given) and tries again; a second 401 means the server refuses this sign-in.
 */
export async function call(account, path, options, renew) {
  let response = await send(account, path, options);
  if (response.status === 401 && renew) {
    await renew();
    response = await send(account, path, options);
  }
  if (response.status === 401) throw refused();
  return response;
}

/** A Problem for a response that wasn't a success, with the server's own reason when it gave one. */
export async function rejected(response) {
  const body = await readJson(response, 20000).catch(() => null);
  const reason = typeof body?.error === "string" ? `: ${body.error.slice(0, 200)}` : "";
  return new Problem(null, "Your server rejected it.", {
    steps: "Try again in a moment.",
    detail: `HTTP ${response.status}${reason}`,
  });
}
