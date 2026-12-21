// The flow registry. A flow is metadata plus ordered steps. Each step sets the whole simulated state from
// scratch (`set`), says what the person does next, and carries the UX notes. `advanceWhen` is a predicate on the
// World: when it becomes true the person has done what the step asks, and the gallery moves to the next step.
import F1 from "./F1.js";
import F2 from "./F2.js";
import F3 from "./F3.js";
import F4 from "./F4.js";
import F5 from "./F5.js";
import F6 from "./F6.js";
import F7 from "./F7.js";
import F8 from "./F8.js";
import F9 from "./F9.js";
import F10 from "./F10.js";
import F11 from "./F11.js";
import F12 from "./F12.js";
import F13 from "./F13.js";
import F14 from "./F14.js";
import F15 from "./F15.js";
import F16 from "./F16.js";
import F17 from "./F17.js";

/**
 * @typedef {import('../model/world.svelte.js').World} World
 * @typedef {'iphone'|'ipad'|'mac'} DeviceId
 * @typedef {{
 *   id: string, title: string, set: (w: World) => void, next: string, notes: string[],
 *   devices?: DeviceId[], advanceWhen?: (w: World) => boolean, advanceTo?: string
 * }} Step
 * @typedef {{
 *   id: string, title: string, summary: string, group: 'Share sheet'|'App'|'Accounts'|'System',
 *   devices: DeviceId[], base: (w: World) => void, steps: Step[]
 * }} Flow
 */

/** @type {Flow[]} */
export const FLOWS = [F1, F2, F3, F4, F5, F6, F7, F8, F9, F10, F11, F12, F13, F14, F15, F16, F17];

export const GROUPS = /** @type {const} */ (["Share sheet", "App", "Accounts", "System"]);

/** @param {string} id */
export const flowById = (id) => FLOWS.find((f) => f.id === id);

/** Steps of a flow that apply to a device. @param {Flow} f @param {DeviceId} d */
export const stepsFor = (f, d) =>
  f.steps
    .filter((s) => !s.devices || s.devices.includes(d))
    // A pointer says click, a finger says tap: the same step reads right on every device.
    .map((s) => (d === "mac" ? { ...s, next: s.next.replace(/\bTap\b/g, "Click").replace(/\btap\b/g, "click") } : s));
