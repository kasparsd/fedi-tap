import { freeColour, selectAccount } from "./accounts.js";
import { atprotoFlow } from "./atproto/flow.js";
import { SIGN_IN_KEY } from "./constants.js";
import { fediverse } from "./fediverse/flow.js";
import { signInProblem } from "./problem.js";
import { saveStore, useStore } from "./store.js";
import { httpsUrl } from "./url.js";

// A sign-in flow is one front door: what a person types, how it is turned into an authorization request,
// and how the callback becomes an account. Every flow has
//
//   name                              saved with the pending sign-in, so the callback finds its flow again
//   claims(value, options)            true when the text is certainly for this flow
//   maybe(value, options)             true when it could be, and is worth trying after the flows that claim it
//   begin(value, options)             -> { redirect, pending }   where to send the browser, and what the
//                                        callback needs (kept in this tab); throws a Problem when it can't
//   finish(params, pending, options)  -> account   from the callback's parameters; throws a Problem
//
// `options` is `{ profileLinkOnly, reconnect }`: `reconnect` is the saved account that must sign in again.
// The list is the one place that names them, in the order they are tried.
const FLOWS = [atprotoFlow, fediverse];

/** The flows to try for what was typed: those that claim it, then any that might take it. */
function flowsFor(value, options) {
  const claimed = FLOWS.filter((flow) => flow.claims(value, options));
  const others = FLOWS.filter((flow) => !claimed.includes(flow) && flow.maybe(value, options));
  return [...claimed, ...others];
}

/**
 * Starts sign-in: the first flow that can begin sends the browser to the server's authorization page, and
 * the failure of the first flow is the one reported when none can. `target` is a shared link to reopen
 * afterwards. `value` is whatever was typed.
 */
export async function authorize(value, { target, ...options } = {}) {
  let first = null;
  for (const flow of flowsFor(value, options)) {
    try {
      const { redirect, pending } = await flow.begin(value, options);
      sessionStorage.setItem(
        SIGN_IN_KEY,
        JSON.stringify({
          ...pending,
          flow: flow.name,
          target: httpsUrl(target)?.href,
          account: value,
        }),
      );
      location.assign(redirect.href);
      return "Opening your server…";
    } catch (failure) {
      first ??= failure;
      // A cancelled lookup is the person's own doing, not a flow that didn't fit.
      if (failure?.name === "AbortError") throw failure;
    }
  }
  throw first;
}

/**
 * Finishes sign-in from the callback parameters and saves the account. `onStarted` is told what the
 * sign-in started with (the shared `target` link and the `account` that was typed), before anything can
 * fail, so a failed return can show both again.
 */
export async function completeSignIn(params, onStarted) {
  let pending = null;
  try {
    pending = JSON.parse(sessionStorage.getItem(SIGN_IN_KEY));
  } catch {
    // A damaged record is treated like a missing one.
  }
  sessionStorage.removeItem(SIGN_IN_KEY);
  const flow = FLOWS.find(({ name }) => name === pending?.flow);
  if (!flow) throw signInProblem("This isn’t the sign-in you started in this tab.");
  onStarted({
    target: httpsUrl(pending.target),
    account: typeof pending.account === "string" ? pending.account : "",
  });
  const account = await flow.finish(params, pending);
  await useStore((store) => {
    // Connecting an account again keeps its colour; its photo is whatever the server says now.
    const colour = store.accounts[account.actor]?.colour ?? freeColour(store.accounts);
    store.accounts[account.actor] = { ...account, colour };
    selectAccount(store, account.actor);
    saveStore(store);
  });
}
