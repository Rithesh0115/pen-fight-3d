import { expect, test } from "vitest";
import { PerspectiveCamera, Vector2, Vector3 } from "three";
import { Stage } from "../src/world/stage";
import { initial } from "../src/game/duel";
import { strikeAt } from "../src/world/controls";
test.each([
  [1366, 768],
  [390, 844],
  [844, 390],
  [768, 1024],
])("world-space aiming round trip at %d x %d", (w, h) => {
  const globals = globalThis as typeof globalThis & {
    innerWidth: number;
    innerHeight: number;
  };
  globals.innerWidth = w;
  globals.innerHeight = h;
  for (const view of ["desk", "top"]) {
    const stage = Object.assign(Object.create(Stage.prototype), {
      camera: new PerspectiveCamera(40, w / h, 0.05, 125),
      target: new Vector3(),
      center: new Vector3(),
      focusPoint: new Vector3(),
      settings: { reduce: true },
      shift: new Vector2(),
      offset: new Vector2(),
    });
    stage.frame(view);
    stage.update(100, true);
    for (const i of [0, 1]) {
      const pose = initial(i, 0.06);
      for (const f of [-1, 0, 1]) {
        const point = strikeAt(pose, 1, f);
        const ndc = point.clone().project(stage.camera);
        expect(Math.abs(ndc.x)).toBeLessThan(1);
        expect(Math.abs(ndc.y)).toBeLessThan(0.75);
        const hit = stage.ray(
          ((1 + ndc.x) * w) / 2,
          ((1 - ndc.y) * h) / 2,
          point.y,
        );
        expect(hit.distanceTo(point)).toBeLessThan(1e-6);
      }
    }
  }
});
test.each([
  [1366, 768],
  [390, 844],
  [844, 390],
  [768, 1024],
])("seated eye follows the active pen at %d × %d", (w, h) => {
  Object.assign(globalThis, { innerWidth: w, innerHeight: h });
  const stage: Stage = Object.assign(Object.create(Stage.prototype), {
    camera: new PerspectiveCamera(40, w / h, 0.05, 125),
    target: new Vector3(),
    center: new Vector3(),
    focusPoint: new Vector3(),
    settings: { reduce: true },
    shift: new Vector2(),
    offset: new Vector2(),
  });
  stage.frame("desk");
  for (let i = 0; i < 16; i++) {
    const from = initial(i % 2, 0.06);
    from.p.x *= 2.25;
    const eye = new Vector3().copy(from.p);
    const angle = (Math.PI * i) / 8;
    stage.seated(
      eye,
      eye.clone().add(new Vector3(2 * Math.cos(angle), 0, 2 * Math.sin(angle))),
    );
    stage.update(100, true);
    const point = strikeAt(from, 1, 0),
      ndc = point.clone().project(stage.camera);
    expect(Math.abs(ndc.x)).toBeLessThan(0.01);
    expect(Math.abs(ndc.y)).toBeLessThan(0.68);
    const hit = stage.ray(
      ((1 + ndc.x) * w) / 2,
      ((1 - ndc.y) * h) / 2,
      point.y,
    );
    expect(hit!.distanceTo(point)).toBeLessThan(1e-5);
  }
});
