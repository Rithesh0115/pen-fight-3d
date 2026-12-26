import { expect, test } from "vitest";
import {
  Box3,
  PerspectiveCamera,
  Spherical,
  Texture,
  Vector2,
  Vector3,
} from "three";
import { classroom } from "../src/world/room";
import { Stage } from "../src/world/stage";
import {
  Traveller,
  blocked,
  slide,
  floor,
  limits,
} from "../src/world/movement";
import type { Art } from "../src/world/surfaces";
import { initial } from "../src/game/duel";
import { strikeAt } from "../src/world/controls";
const texture = new Texture();
const art = new Proxy({} as Art, { get: () => texture });
const empty = { solids: [], seats: [] };
test.each([0, 1, 2])(
  "room %i supports each seat and complete orbit without solid overlaps",
  (id) => {
    const space = classroom(art, id, 1, 2);
    const t = new Traveller();
    expect(blocked(t.position, space, true)).toBe(false);
    expect(space.seats.filter((s) => s.hero)).toHaveLength(1);
    for (const seat of space.seats) {
      t.sit(seat);
      expect(blocked(t.position, space, false)).toBe(false);
      t.stand(space);
    }
    // Sweep the minimum elevation and closer overhead paths.
    for (const elevation of [0.34, 0.62, 1.15, Math.PI / 2]) {
      for (let a = 0; a < Math.PI * 2; a += 0.13)
        for (let radius = 2.35; radius <= 14; radius += 0.42) {
          const pos = new Vector3().setFromSpherical(
            new Spherical(radius, Math.PI / 2 - elevation, a),
          );
          if (blocked(pos, space, false))
            throw Error("Obstructed camera at " + pos.toArray());
        }
    }
    t.keys.add("KeyW");
    for (let i = 0; i < 6; i++) t.step(0.15, space, 2.5, false);
    expect(t.nearest(space)?.hero).toBe(true);
    expect(t.position.z).toBeGreaterThan(7.45);
    t.jump();
    for (let i = 0; i < 10; i++) t.step(0.15, space, 2.5, false);
    expect(t.position.z).toBeGreaterThan(7.45);
    expect(t.altitude).toBe(0);
  },
);
test("accelerates, decelerates, runs, jumps, crouches and clamps lens and pitch", () => {
  const t = new Traveller();
  t.keys.add("KeyW");
  t.step(0.03, empty, 1, false);
  const before = t.velocity.length();
  expect(before).toBeLessThan(13);
  t.keys.add("ShiftLeft");
  t.step(0.15, empty, 1, false);
  expect(t.velocity.length()).toBeGreaterThan(13);
  t.keys.clear();
  t.step(0.05, empty, 1, false);
  expect(t.velocity.length()).toBeGreaterThan(0);
  t.jump();
  t.step(0.12, empty, 1, false);
  expect(t.altitude).toBeGreaterThan(0);
  for (let i = 0; i < 9; i++) t.step(0.1, empty, 1, false);
  expect(t.position.y).toBeCloseTo(8.3);
  t.keys.add("KeyC");
  t.step(0.12, empty, 1, false);
  expect(t.position.y).toBeLessThan(4);
  t.look(5500, 9000, 2);
  t.magnify(100);
  expect(t.yaw).toBeLessThan(-Math.PI * 2);
  expect(t.tilt).toBe(-1.55);
  expect(t.zoom).toBe(2.8);
});
test("a large move cannot tunnel through thin furniture and can slide along it", () => {
  const room = {
    solids: [new Box3(new Vector3(-4, -5, -0.01), new Vector3(4, 1, 0.01))],
    seats: [],
  };
  for (const walk of [false, true]) {
    const p = new Vector3(0, walk ? 8 : 0, 12);
    slide(p, new Vector3(3, 0, -40), room, walk);
    expect(p.z).toBeGreaterThan(0);
    expect(p.x).toBeCloseTo(3);
  }
});
test("flight remains inside all six boundaries and returns to the walking anchor", () => {
  const t = new Traveller(),
    start = t.position.clone();
  t.flight();
  for (const sign of [-1, 1]) {
    slide(
      t.position,
      new Vector3(sign * 80, sign * 80, sign * 80),
      empty,
      false,
    );
    expect(limits.containsPoint(t.position)).toBe(true);
    expect(t.position.y).toBeGreaterThan(floor);
    expect(blocked(t.position, empty, false)).toBe(false);
  }
  t.stand(empty);
  expect(t.position.distanceTo(start)).toBeLessThan(0.001);
});
test.each([
  [1366, 768],
  [390, 844],
  [844, 390],
])("rotating across both sides keeps pen strikes aligned %i by %i", (w, h) => {
  Object.assign(globalThis, { innerWidth: w, innerHeight: h });
  const camera = new PerspectiveCamera(40, w / h, 0.05, 125);
  const stage: Stage = Object.assign(Object.create(Stage.prototype), {
    camera,
    settings: { reduce: true },
    target: new Vector3(),
    center: new Vector3(),
    focusPoint: new Vector3(),
    shift: new Vector2(),
    offset: new Vector2(),
  });
  stage.frame("desk");
  stage.update(1, true);
  for (let n = 0; n < 40; n++) {
    stage.orbit(61, n % 2 ? 58 : -58, n % 2 ? 1.03 : 1 / 1.03);
    stage.update(2 + n, true);
    for (const i of [0, 1])
      for (const f of [-1, 0, 1]) {
        const point = strikeAt(initial(i, 0.06), 1, f),
          ndc = point.clone().project(camera);
        const hit = stage.ray(
          ((1 + ndc.x) * w) / 2,
          ((1 - ndc.y) * h) / 2,
          point.y,
        );
        expect(hit!.distanceTo(point)).toBeLessThan(1e-6);
      }
  }
});

test.each([0, 1, 2])(
  "live match movement stays clear and preserves pen ray mapping in room %i",
  (id) => {
    Object.assign(globalThis, { innerWidth: 1280, innerHeight: 720 });
    const room = classroom(art, id, 1, 2);
    const camera = new PerspectiveCamera(40, 1280 / 720, 0.05, 125);
    const stage: Stage = Object.assign(Object.create(Stage.prototype), {
      camera,
      settings: { reduce: true },
      target: new Vector3(),
      center: new Vector3(),
      focusPoint: new Vector3(),
      shift: new Vector2(),
      offset: new Vector2(),
    });
    stage.frame("desk");
    stage.update(0, true);
    const first = stage.target.clone();
    stage.moveMatch(0, 0, 1, 0.5);
    expect(stage.target.y).toBeGreaterThan(first.y);
    expect(Math.hypot(stage.target.x, stage.target.z)).toBeCloseTo(
      Math.hypot(first.x, first.z),
    );
    const raised = stage.target.clone();
    stage.moveMatch(0, 1, 0, 0.4);
    expect(stage.target.y).toBeCloseTo(raised.y);
    expect(Math.hypot(stage.target.x, stage.target.z)).toBeLessThan(
      Math.hypot(raised.x, raised.z),
    );
    for (let n = 0; n < 180; n++) {
      stage.moveMatch(n < 90 ? 1 : -1, Math.sin(n / 8), Math.cos(n / 13), 0.7);
      stage.update(n + 1, true);
      expect(blocked(camera.position, room, false)).toBe(false);
      const point = strikeAt(initial(n % 2, 0.06), 1, 0);
      const ndc = point.clone().project(camera);
      const hit = stage.ray((1 + ndc.x) * 640, (1 - ndc.y) * 360, point.y);
      expect(hit!.distanceTo(point)).toBeLessThan(1e-5);
    }
  },
);
