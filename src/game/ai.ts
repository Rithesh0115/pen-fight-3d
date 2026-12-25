import { create } from "./physics";
type Game = ReturnType<typeof create>;
export function plan(g: Game, level: string, rng = Math.random) {
  const [blue, red] = g.pens.map((b) => b.translation());
  const dx = blue.x - red.x,
    dz = blue.z - red.z,
    d = Math.hypot(dx, dz);
  const direct = Math.atan2(dx, -dz),
    noise = rng() * 2 - 1;
  const power = Math.min(100, Math.round(55 + 115 * d));
  if (level === "Easy")
    return { a: direct + noise * 0.38, p: Math.round(48 + rng() * 32) };
  if (level === "Medium") return { a: direct + noise * 0.105, p: power };
  let best = { a: direct, p: power },
    value = -Infinity;
  for (const [angle, p] of [
    [0, 100],
    [0, power],
    [0, 60],
    [-0.13, 96],
    [0.13, 96],
    [-0.28, 85],
    [0.28, 85],
  ]) {
    const sim = create();
    try {
      sim.advance(0.1);
      for (let k = 0; k < 5; k++) sim.advance(0.1);
      sim.pens.forEach((b, k) => {
        b.setTranslation(g.pens[k].translation(), true);
        b.setRotation(g.pens[k].rotation(), true);
        b.setLinvel({ x: 0, y: 0, z: 0 }, true);
        b.setAngvel({ x: 0, y: 0, z: 0 }, true);
      });
      const a = direct + angle;
      if (!sim.fire(1, a, p, 0)) continue;
      for (let k = 0; k < 24 && sim.status() === "Moving"; k++)
        sim.advance(0.1);
      const [risk, safety] = sim.pens.map((b) => {
        let v = b.translation();
        return Math.max(Math.abs(v.x) / 0.35, Math.abs(v.z) / 0.25);
      });
      const score = sim.out[1]
        ? sim.out[0]
          ? -2
          : -10
        : sim.out[0]
          ? 10
          : risk - 0.55 * safety;
      if (score > value) {
        value = score;
        best = { a, p };
      }
      if (score === 10) break;
    } finally {
      sim.world.free();
    }
  }
  return best;
}
