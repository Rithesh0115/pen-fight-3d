import { expect, it, beforeAll } from "vitest";
import { boot, Duel, heading, validShot } from "../src/game/duel";
import { field, nearestTarget } from "../src/game/league";
import { defaults } from "../src/game/spec";
import { choose } from "../src/game/ai";
beforeAll(async () => {
  await boot;
});
function settle(d: Duel) {
  while (d.phase === "moving") d.step();
}
it.each([0, 1, 2, 3])("challenge %i is solvable in one shot", (i) => {
  const d = new Duel("Challenge", defaults, undefined, i);
  try {
    const [a, b] = d.pose();
    d.shoot({
      power: 1,
      strike: 0,
      angle: heading(a, b) - [0, 0, 0.32, 0.16][i],
    });
    settle(d);
    expect(d.phase).toBe("finished");
    expect(d.winner).toBe(0);
    expect(d.shoot({ angle: 0, power: 1, strike: 0 })).toBe(false);
  } finally {
    d.dispose();
  }
});
it("requires a target hit after the rail", () => {
  const d = new Duel("Challenge", defaults, undefined, 2);
  const [a, b] = d.pose();
  d.shoot({ angle: heading(a, b), power: 0.5, strike: 0 });
  settle(d);
  expect(d.winner).toBe(1);
  d.dispose();
});
it.each([4, 6, 8])(
  "keeps %i competitors separate and skips eliminated players",
  (n) => {
    const d = new Duel("Royale", field(defaults[0], n));
    try {
      const poses = d.pose();
      expect(Number.isFinite(nearestTarget(d.snapshot()))).toBe(true);
      d.world.step(d.queue);
      d.pose().forEach(({ p }, i) =>
        expect(Math.hypot(p.x - poses[i].p.x, p.z - poses[i].p.z)).toBeLessThan(
          0.001,
        ),
      );
      d.bodies[1].setTranslation({ x: 0, y: -1, z: 0 }, true);
      d.shoot({ power: 0.05, angle: 0, strike: 0 });
      settle(d);
      expect(d.turn).toBe(2);
      expect(d.bodies[1].isEnabled()).toBe(false);
      d.bodies.forEach((b, i) => {
        if (i !== 2) b.setTranslation({ x: 0, y: -1, z: 0 }, true);
      });
      d.shoot({ power: 0.05, angle: 0, strike: 0 });
      settle(d);
      expect(d.phase).toBe("finished");
      expect(d.winner).toBe(2);
    } finally {
      d.dispose();
    }
  },
);
it("bounds side spin and leaves the original shot intact", () => {
  const shot = { angle: 0, power: 0.61, strike: 0 };
  for (const spin of [1.1, Infinity, NaN, -2])
    expect(validShot({ ...shot, spin })).toBe(false);
  function path(spin?: number) {
    const d = new Duel("Online");
    d.shoot({ ...shot, spin });
    for (let i = 0; i < 22; i++) d.step();
    const value = d.pose()[0].p.z;
    d.dispose();
    return value;
  }
  expect(path()).toBe(path(0));
  expect(Math.abs(path(1) - path(-1))).toBeGreaterThan(0.05);
});
it("champion scores shots away from the live simulation", () => {
  const d = new Duel("Career"),
    state = d.snapshot();
  try {
    expect(validShot(choose(state, 3))).toBe(true);
    expect(d.snapshot()).toEqual(state);
  } finally {
    d.dispose();
  }
});
