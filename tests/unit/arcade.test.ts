import { test, expect, beforeAll } from "vitest";
import R from "@dimforge/rapier3d-compat";
import { create } from "../../src/game/physics";
import { readStars } from "../../src/game/arcade";
beforeAll(async () => {
  await R.init();
});
function ready(g: ReturnType<typeof create>) {
  for (let k = 0; k < 50; k++) g.advance(0.1);
  expect(g.status()).toBe("Ready");
}
test("classic isolated", () => {
  let g = create(2, 2);
  ready(g);
  expect(g.kit + g.arena).toBe(0);
  expect(g.fire(0, 0, 20, 0, "Boost")).toBe(false);
  g.world.free();
});
for (let k = 0; k < 3; k++)
  test("arena and kit " + k, () => {
    let g = create(k, k, true);
    ready(g);
    expect(g.pens[0].mass()).toBeCloseTo([0.012, 0.01, 0.015][k], 5);
    expect(g.fire(0, 0, 15, 0, "Boost")).toBe(true);
    expect(-g.pens[0].linvel().z).toBeCloseTo(
      (0.025 * 0.15 * 1.25) / g.pens[0].mass(),
      4,
    );
    ready(g);
    expect(g.fire(0, 0, 15, 0, "Brake")).toBe(false);
    expect(g.fire(1, 0, 15, 0, "Brake")).toBe(true);
    expect(g.pens[1].linearDamping()).toBe(3);
    g.world.free();
  });
test("saved progress", () => {
  expect(readStars("2")).toBe(2);
  for (let x of ["-1", "bad", "0.5", null]) expect(readStars(x)).toBe(0);
});
