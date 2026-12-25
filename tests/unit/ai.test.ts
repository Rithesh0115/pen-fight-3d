import { test, expect, beforeAll } from "vitest";
import R from "@dimforge/rapier3d-compat";
import { create } from "../../src/game/physics";
import { plan } from "../../src/game/ai";
beforeAll(async () => {
  await R.init();
});
for (const level of ["Easy", "Medium", "Hard"])
  test(level, () => {
    const g = create();
    for (let k = 0; k < 10; k++) g.advance(0.1);
    const before = g.pens.map((b) => b.translation());
    const shot = plan(g, level, () => 0.66);
    expect(g.pens.map((b) => b.translation())).toEqual(before);
    expect(g.fire(1, shot.a, shot.p, 0)).toBe(true);
    expect(g.fire(1, shot.a, shot.p, 0)).toBe(false);
    for (let k = 0; k < 160; k++) g.advance(0.1);
    expect(g.status()).not.toBe("Reset required");
    g.world.free();
  });
