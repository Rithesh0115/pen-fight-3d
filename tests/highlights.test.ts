import { beforeAll, expect, test } from "vitest";
import { boot, Duel, type Shot, heading, equipped } from "../src/game/duel";
import { Cup, Highlight, predict, strikesChalk } from "../src/game/highlights";
import { ShotEffects } from "../src/world/shotEffects";
import { Session } from "../src/session";
beforeAll(async () => {
  await boot;
});

function setup(mode: ConstructorParameters<typeof Duel>[0] = "Practice") {
  const d = new Duel(mode);
  const state = d.snapshot();
  const shot: Shot = {
    angle: heading(state.poses[0], state.poses[1]),
    power: 0.74,
    strike: 0,
  };
  return { d, state, shot };
}
test("paths match the simulated barrel centres without changing the live game", () => {
  const { d, state, shot } = setup();
  const paths = predict(state, shot);
  expect(d.snapshot()).toEqual(state);
  expect(paths.every((p) => p.length > 1)).toBe(true);
  d.shoot(shot);
  const clip = new Highlight(state.poses);
  while (d.phase === "moving") {
    d.step();
    clip.record(d.pose(), d.kits, true);
  }
  paths.forEach((points, i) =>
    points.forEach((p) =>
      expect(
        clip.poses.some(
          (frame) => frame[i].p.x === p.x && frame[i].p.z === p.z,
        ),
      ).toBe(true),
    ),
  );
  expect(clip.sample(0)).toEqual(state.poses);
  expect(clip.sample(clip.duration)).toEqual(d.pose());
  expect(clip.broken[1]).toBeLessThan(Infinity);
  expect(new Highlight(d.pose(), clip.broken).broken[1]).toEqual(-Infinity);
  expect(new Highlight(d.pose()).broken[1]).toEqual(Infinity);
  d.dispose();
});
test("spinning ends can break chalk and falling pens cannot", () => {
  const { d, state } = setup();
  const pose = {
    q: { x: 0, y: 0, z: 0, w: 1 },
    p: { x: 0.8, y: 0.06, z: -0.06 },
  };
  expect(strikesChalk(pose, state.kits[0], 1)).toBe(true);
  pose.p.y = -0.8;
  expect(strikesChalk(pose, state.kits[0], 1)).toBe(false);
  d.dispose();
});
test("knockout cutaway, slow replay and skipping never advance the duel or change points", () => {
  const { d, state, shot } = setup("Arcade");
  const g: Session = Object.assign(Object.create(Session.prototype), {
    mode: "Arcade",
    panel: "play",
    d,
    state,
    pref: { points: 0, reduce: false, cinema: true },
    sound: { tap() {} },
    set(p: object) {
      Object.assign(g.pref, p);
    },
    clear() {},
    refresh() {},
    lag: 0,
  });
  g.releaseShot({ ...shot, angle: shot.angle - 0.21, power: 1 }, false);
  while (d.phase === "moving") g.advance(0.04);
  expect(g.replay?.cinema).toBe(true);
  expect(g.pref.points).toBe(1);
  const before = d.snapshot();
  g.advance(0.1);
  g.endReplay();
  g.showReplay();
  expect(g.replay?.cinema).toBe(false);
  expect(g.canPlay()).toBe(false);
  for (let i = 0; i < 200 && g.replay; i++) g.advance(0.1);
  expect(g.replay).toBeUndefined();
  expect(g.pref.points).toBe(1);
  expect(d.snapshot()).toEqual(before);
  d.dispose();
});
test("four players advance through distinct semifinals into a final", () => {
  const cup = new Cup(["A", "B", "C", "D"]);
  expect(cup.pair).toEqual(["A", "B"]);
  expect(cup.record(-1)).toBe(false);
  cup.record(1);
  expect(cup.pair).toEqual(["C", "D"]);
  cup.record(0);
  expect(cup.pair).toEqual(["B", "C"]);
  cup.record(1);
  expect(cup.winners[2]).toBe("C");
  expect(cup.record(0)).toBe(false);
  expect(() => new Cup(["A", " a", "x", "Y"])).toThrow();
});
test("abilities are gated, single use and limited to Arcade", () => {
  expect(equipped(1, 0)).toBe(0);
  expect(equipped(1, 1)).toBe(1);
  expect(equipped(2, 2)).toBe(0);
  expect(equipped(2, 3)).toBe(2);
  expect(equipped(44, 100)).toBe(0);
  for (const mode of ["Online", "Local", "Solo", "Practice"] as const) {
    const { d, shot } = setup(mode);
    expect(d.shoot(shot, true, 1)).toBe(false);
    d.dispose();
  }
  const speeds = [0, 1, 2].map((i) => {
    const { d, shot } = setup("Arcade");
    d.shoot(shot, true, i);
    const { x, z } = d.bodies[0].linvel();
    expect(d.boosts[0]).toBe(false);
    d.dispose();
    return Math.hypot(x, z);
  });
  expect(speeds[1]).toBeGreaterThan(speeds[0]);
  expect(speeds[2]).toBeLessThan(speeds[0]);
});
test("the animated hand withdraws and one windup yields exactly one impulse", () => {
  const { d, state, shot } = setup("Local");
  const g: Session = Object.assign(Object.create(Session.prototype), {
    mode: "Local",
    panel: "play",
    d,
    state,
    pref: { showHand: true, reduce: false },
    sound: { tap() {} },
    refresh() {},
    lag: 0,
  });
  g.begin(shot, false);
  g.advance(0.1);
  expect(g.canPlay()).toBe(false);
  expect(d.serial).toBe(0);
  g.advance(0.13);
  g.advance(0.08);
  expect(d.serial).toBe(1);
  const fx = new ShotEffects();
  fx.poseHand(state.poses, 0, 1, shot, -0.12);
  expect(fx.hand.palm.visible).toBe(true);
  fx.poseHand(state.poses, 0, 1, shot, 0.18);
  expect(fx.hand.palm.visible).toBe(false);
  d.dispose();
});
