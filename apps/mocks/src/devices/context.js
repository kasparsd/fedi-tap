// Device frames provide this context; screens read it and adapt, the way SwiftUI views read
// `horizontalSizeClass` and the platform. Screens never branch on the device name for content.
import { getContext, setContext } from "svelte";

const DEVICE = Symbol("device");
const WORLD = Symbol("world");

/**
 * @typedef {{ device: 'iphone'|'ipad'|'mac', idiom: 'touch'|'mac', sizeClass: 'compact'|'regular' }} DeviceContext
 */

/** @param {() => DeviceContext} read Getter so the context stays reactive. */
export function provideDevice(read) {
  setContext(DEVICE, {
    get device() {
      return read().device;
    },
    get idiom() {
      return read().idiom;
    },
    get sizeClass() {
      return read().sizeClass;
    },
  });
}

/** @returns {DeviceContext} */
export function useDevice() {
  return getContext(DEVICE);
}

/** @param {import('../model/world.svelte.js').World} world */
export function provideWorld(world) {
  setContext(WORLD, world);
}

/** @returns {import('../model/world.svelte.js').World} */
export function useWorld() {
  return getContext(WORLD);
}
