<script>
  // One device showing one step of one flow, driven by its own World. The gallery's centre stage uses it with
  // `advance` on (clicking the right control moves to the next step); the Screens index uses it read-only.
  import { untrack } from "svelte";
  import { FLOWS, stepsFor } from "../flows/index.js";
  import { provideWorld } from "../devices/context.js";
  import IPad from "../devices/IPad.svelte";
  import IPhone from "../devices/IPhone.svelte";
  import Mac from "../devices/Mac.svelte";
  import { World, timing } from "../model/world.svelte.js";
  import Scene from "../screens/Scene.svelte";
  import { DT } from "./router.svelte.js";

  /** @type {{ flowId: string, step: number, device: 'iphone'|'ipad'|'mac', theme: 'light'|'dark', dt: keyof typeof DT, advance?: boolean, onadvance?: (n: number) => void, onworld?: (w: World) => void }} */
  let { flowId, step, device, theme, dt, advance = false, onadvance, onworld } = $props();

  const w = new World();
  provideWorld(w);
  $effect(() => onworld?.(w));
  const flow = $derived(/** @type {import('../flows/index.js').Flow} */ (FLOWS.find((f) => f.id === flowId)));
  const steps = $derived(stepsFor(flow, device));
  const cur = $derived(steps[Math.min(step, steps.length) - 1]);
  let armed = $state(false);

  // Build the step's state from scratch whenever flow, step or device change.
  $effect.pre(() => {
    const [f, d, c, n, count] = [flow, device, cur, step, steps.length];
    untrack(() => {
      armed = false;
      w.device = d;
      w.reset();
      f.base(w);
      c.set(w);
      /** @type {any} */ (window).__mock = { w, cur: c, step: n, count };
    });
    const t = setTimeout(() => (armed = true), 0);
    return () => clearTimeout(t);
  });

  // Clicking the right control inside the mock moves on to the next step.
  $effect(() => {
    if (!advance || !armed || !cur.advanceWhen) return;
    if (cur.advanceWhen(w) && step < steps.length) {
      const to = cur.advanceTo ? steps.findIndex((s) => s.id === cur.advanceTo) + 1 : 0;
      const n = to > 0 ? to : step + 1;
      const t = setTimeout(() => onadvance?.(n), timing.instant ? 0 : 450);
      return () => clearTimeout(t);
    }
  });

  const scale = $derived(DT[dt]);
  const appName = $derived(w.ui.host === "feditap" ? "FediTap" : w.ui.host === "photos" ? "Photos" : "Safari");
</script>

{#if device === "iphone"}
  <IPhone {theme} {scale}><Scene /></IPhone>
{:else if device === "ipad"}
  <IPad {theme} {scale}><Scene /></IPad>
{:else}
  <Mac {theme} {scale} {appName}><Scene /></Mac>
{/if}
