import R from "@dimforge/rapier3d-compat";
import { test, expect, beforeAll } from "vitest";
import { create, dt } from "../../src/game/physics";
beforeAll(async () => {
  await R.init();
});
function run(power: number, offset = 0, angle = 0, hz = 120) {
  let g = create();
  for (let k = 0; k < 120; k++) g.advance(dt);
  expect(g.status()).toBe("Ready");
  expect(g.pens[0].translation().y).toBeCloseTo(0.006, 3);
  expect(g.fire(0, angle, power, offset)).toBe(true);
  expect(g.fire(0, angle, power, offset)).toBe(false);
  let spin = Math.abs(g.pens[0].angvel().y),
    speed = 0;
  for (let k = 0; k < hz * 16; k++) {
    g.advance(1 / hz);
    speed = Math.max(speed, Math.abs(g.pens[1].linvel().z));
  }
  let result = { spin, speed, state: g.status(), z: g.pens[0].translation().z };
  g.world.free();
  console.log(result);
  return result;
}
test("max transfer", () => expect(run(100).speed).toBeGreaterThan(0.1));
test("spin", () => expect(run(40, 1).spin).toBeGreaterThan(run(40).spin + 1));
test("exit", () => expect(run(100, 0, Math.PI).state).toBe("Blue out"));
test("settle and cadence", () => {
  let r = run(25, 0, 0, 30);
  expect(r.state).toBe("Ready");
  expect(r.z).toBeCloseTo(run(25, 0, 0, 144).z, 5);
});
test("contact cue fires on pen impact", () => {
  const game = create();
  for (let i = 0; i < 120; i++) game.advance(dt);
  expect(game.impact.count).toBe(0);
  game.fire(0, 0, 100, 0);
  for (let i = 0; i < 120; i++) game.advance(dt);
  expect(game.impact.count).toBeGreaterThan(0);
  expect(Number.isFinite(game.impact.x)).toBe(true);
  game.world.free();
});
