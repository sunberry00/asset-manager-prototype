import { describe, expect, it } from "vitest";
import { areNeighbouringTypes } from "../asset";

describe("areNeighbouringTypes", () => {
  it("accepts adjacent levels in both directions", () => {
    expect(areNeighbouringTypes("software", "hardware")).toBe(true);
    expect(areNeighbouringTypes("service", "software")).toBe(true);
    expect(areNeighbouringTypes("service", "procedure")).toBe(true);
  });

  it("rejects the same level and levels further apart", () => {
    expect(areNeighbouringTypes("software", "software")).toBe(false);
    expect(areNeighbouringTypes("hardware", "service")).toBe(false);
    expect(areNeighbouringTypes("hardware", "procedure")).toBe(false);
  });
});
