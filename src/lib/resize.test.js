import { describe, expect, it } from "vitest";
import { canResize, smallerScale } from "./resize.js";

describe("canResize", () => {
  it("takes still pictures, and leaves one that could move", () => {
    expect(["image/jpeg", "image/png", "image/webp"].every((type) => canResize({ type }))).toBe(
      true,
    );
    expect(canResize({ type: "image/gif" })).toBe(false);
  });
});

describe("smallerScale", () => {
  it("aims a little under the size by area", () => {
    expect(smallerScale(1, 4, 1)).toBeCloseTo(0.475);
  });

  it("always gets smaller, even when only just over", () => {
    expect(smallerScale(1, 101, 100)).toBe(0.9);
  });
});
