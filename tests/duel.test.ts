import { beforeAll, test, expect } from "vitest";
import { Duel, boot, validShot, heading } from "../src/game/duel";
import { pens } from "../src/game/spec";
import { choose } from "../src/game/ai";
beforeAll(async () => {
  await boot;
});
const settle = (d: Duel) => {
  while (d.phase === "moving") d.step();
  expect(d.ticks).toBeLessThanOrEqual(600);
};
test.each(pens.map((p, i) => [i, p.name] as const))(
  "%i %s has stable contact and a valid impulse",
  (model) => {
    const d = new Duel("Local", [
      { model, color: 0 },
      { model, color: 1 },
    ]);
    expect(d.bodies[0].mass() * 1000).toBeCloseTo(pens[model].g);
    const s = {
      angle: heading(d.pose()[0], d.pose()[1]),
      power: 0.82,
      strike: 0,
    };
    expect(d.shoot(s)).toBe(true);
    expect(d.shoot(s)).toBe(false);
    settle(d);
    expect(d.hit).toBe(true);
    expect(d.pose().every((o) => Number.isFinite(o.p.x))).toBe(true);
    if (d.phase === "aim") expect(d.turn).toBe(1);
    d.dispose();
  },
);
test("reject malformed or excessive shots", () => {
  const d = new Duel("Local");
  for (let [power, angle, strike] of [
    [1.1, 0, 0],
    [0, 0, 0],
    [0.5, NaN, 0],
    [0.6, 0, Infinity],
    [0.7, -7, 0],
    [0.5, 0, -1.1],
  ])
    expect(d.shoot({ angle, power, strike })).toBe(false);
  expect(d.serial).toBe(0);
  d.dispose();
});
test("strike position changes spin, boosts are single use", () => {
  const d = new Duel("Arcade");
  expect(d.shoot({ angle: -1.57, power: 0.29, strike: 0.91 }, true)).toBe(true);
  expect(Math.abs(d.bodies[0].angvel().y)).toBeGreaterThan(1);
  settle(d);
  d.turn = 0;
  expect(d.shoot({ angle: 0, power: 0.4, strike: 0 }, true)).toBe(false);
  d.dispose();
});
test("double fall, alternating rounds, first to three and match lock", () => {
  const d = new Duel("Local");
  const lose = (both: boolean) => {
    d.shoot({ angle: 0, power: 0.1, strike: 0 });
    for (let i = both ? 0 : 1; i < 2; i++)
      d.bodies[i].setTranslation({ x: 4, y: 0, z: 0 }, true);
    settle(d);
  };
  lose(true);
  expect(d.score).toEqual([0, 0]);
  expect(d.winner).toBe(-1);
  for (let i = 1; i <= 3; i++) {
    expect(d.next()).toBe(true);
    expect(d.turn).toBe(i % 2);
    lose(false);
    expect(d.score).toEqual([i, 0]);
  }
  expect(d.phase).toBe("finished");
  expect(d.next()).toBe(false);
  d.dispose();
});
test("independent simulations repeat, AI preview leaves live world intact", () => {
  const d = new Duel("Solo"),
    copy = new Duel("Solo"),
    start = d.snapshot();
  for (let level of [0, 1, 2]) {
    const s = choose(start, level);
    expect(validShot(s)).toBe(true);
    if (level === 2) {
      expect(d.snapshot()).toEqual(start);
      d.shoot(s);
      copy.shoot(s);
      settle(d);
      settle(copy);
      expect(d.snapshot()).toEqual(copy.snapshot());
    }
  }
  d.dispose();
  copy.dispose();
});

test("all 36 pen pairings settle under a full-power off-centre strike", () => {
  for (let i = 0; i < pens.length; i++)
    for (let j = 0; j < pens.length; j++) {
      const d = new Duel("Local", [
        { model: i, color: 0 },
        { model: j, color: 1 },
      ]);
      try {
        const [from, to] = d.pose();
        expect(
          d.shoot({
            angle: heading(from, to),
            power: 1,
            strike: i % 2 ? 0.72 : -0.72,
          }),
        ).toBe(true);
        settle(d);
        for (const pose of d.pose()) {
          for (const value of [
            ...Object.values(pose.p),
            ...Object.values(pose.q),
          ])
            expect(Number.isFinite(value)).toBe(true);
        }
        expect(d.ticks).toBeLessThan(600);
      } finally {
        d.dispose();
      }
    }
});
test("practice retains control and cannot lock after three points", () => {
  const d = new Duel("Practice");
  try {
    for (let i = 0; i < 4; i++) {
      d.shoot({ angle: 0, power: 0.13, strike: 0 });
      settle(d);
      expect(d.turn).toBe(0);
      d.shoot({ angle: 1.57, power: 1, strike: 0 });
      settle(d);
      expect(d.phase).toBe("round");
      expect(d.next()).toBe(true);
    }
    expect(d.score).toEqual([0, 4]);
  } finally {
    d.dispose();
  }
});
