import { verifyEvent } from "nostr-tools/pure";
import { MAX_RESPONSE } from "../constants.js";
import { requestSignal } from "../signal.js";
import { ONLY_RELAY } from "./config.js";

// Reading from relays (NIP-01): one request to each, over its own WebSocket. A relay is not trusted:
// an event counts only when its signature holds and it is what was asked for.

const TIMEOUT = 8000;
// Once one relay has answered, how long the others get to offer a newer version.
const GRACE = 700;

/** Whether an event is one the filter asked for. */
function matches(event, filter) {
  return Object.entries(filter).every(([name, wanted]) => {
    if (name === "ids") return wanted.includes(event.id);
    if (name === "authors") return wanted.includes(event.pubkey);
    if (name === "kinds") return wanted.includes(event.kind);
    if (name === "#d")
      return event.tags.some(([tag, value]) => tag === "d" && wanted.includes(value));
    return true;
  });
}

function genuine(event, filter) {
  try {
    return matches(event, filter) && verifyEvent(event);
  } catch {
    return false;
  }
}

/**
 * The newest event matching `filter` on any of `relays`, or null. `answered` is false when no relay
 * could be reached at all, which is not the same as there being no such event.
 */
export function newest(asked, filter) {
  const relays = ONLY_RELAY ? [ONLY_RELAY] : asked;
  const signal = requestSignal(TIMEOUT);
  return new Promise((resolve, reject) => {
    const sockets = [];
    let best = null;
    let answered = false;
    let open = relays.length;
    let grace;
    let finished = false;
    const close = () => {
      finished = true;
      clearTimeout(grace);
      signal.removeEventListener("abort", stopped);
      for (const socket of sockets) socket.close();
    };
    const finish = () => {
      if (finished) return;
      close();
      resolve({ event: best, answered });
    };
    // A timeout settles with what arrived; the person cancelling ends the task.
    function stopped() {
      if (signal.reason?.name === "TimeoutError") return finish();
      close();
      reject(signal.reason);
    }
    if (signal.aborted) return stopped();
    signal.addEventListener("abort", stopped, { once: true });
    for (const relay of relays) {
      let done = false;
      const settle = () => {
        if (done || finished) return;
        done = true;
        open -= 1;
        if (!open) finish();
      };
      let socket;
      try {
        socket = new WebSocket(relay);
      } catch {
        settle();
        continue;
      }
      sockets.push(socket);
      socket.onopen = () =>
        socket.send(JSON.stringify(["REQ", "feditap", { ...filter, limit: 1 }]));
      socket.onerror = settle;
      socket.onclose = settle;
      socket.onmessage = ({ data }) => {
        if (finished || typeof data !== "string" || data.length > MAX_RESPONSE) return;
        let message;
        try {
          message = JSON.parse(data);
        } catch {
          return;
        }
        if (!Array.isArray(message) || message[1] !== "feditap") return;
        const [type, , event] = message;
        if (type === "EVENT" && genuine(event, filter)) {
          answered = true;
          if (!best || event.created_at > best.created_at) best = event;
          grace ??= setTimeout(finish, GRACE);
        } else if (type === "EOSE") {
          answered = true;
          settle();
        }
      };
    }
    if (!relays.length) finish();
  });
}
