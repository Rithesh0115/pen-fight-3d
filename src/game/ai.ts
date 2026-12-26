import { Duel, State, Shot, heading } from "./duel";
export function choose(state: State, level: number, rng = Math.random): Shot {
  const i = state.turn,
    other = 1 - i;
  const angle = heading(state.poses[i], state.poses[other]);
  const wrap = (v: number) => Math.atan2(Math.sin(v), Math.cos(v));
  if (level < 2)
    return {
      angle: wrap(angle + (rng() - 0.5) * (level ? 0.21 : 0.77)),
      power: (level ? 0.68 : 0.46) + 0.31 * rng(),
      strike: (rng() - 0.5) * (level ? 0.32 : 0.85),
    };
  let best = -Infinity,
    result = { angle, power: 0.8, strike: 0 };
  for (let [offset, power, strike] of [
    [0, 1, 0],
    [0, 0.68, 0],
    [0.16, 0.98, 0],
    [-0.16, 0.98, 0],
    [0, 0.94, -0.45],
    [0, 0.94, 0.45],
    [0.32, 0.86, 0.15],
    [-0.32, 0.86, -0.15],
    [0.06, 0.55, 0],
    [-0.06, 0.55, 0],
    [0.18, 0.74, 0.26],
    [-0.18, 0.74, -0.26],
    ...(level >= 3
      ? [
          [0.23, 1, 0],
          [-0.23, 1, 0],
          [0.115, 1, 0.32],
          [-0.115, 1, -0.32],
          [0, 0.42, 0],
          [0.08, 0.65, 0.7],
          [-0.08, 0.65, -0.7],
        ]
      : []),
  ]) {
    const sim = new Duel("Solo", state.kits, state.poses);
    sim.turn = i;
    const shot = { angle: wrap(angle + offset), power, strike };
    sim.shoot(shot);
    while (sim.phase === "moving") sim.step();
    const edge = (n: number) => {
      const p = sim.bodies[n].translation();
      return Math.max(Math.abs(p.x) / 3.2, Math.abs(p.z) / 2.1);
    };
    let score =
      sim.winner === i
        ? 100
        : sim.winner === other
          ? -100
          : sim.phase === "round"
            ? -2
            : edge(other) - 0.58 * edge(i) + (sim.hit ? 0.5 : 0);
    // Estimate an opponent's immediate reply. Penalize leaving an easy KO.
    if (level >= 3 && sim.phase === "aim") {
      const positions = sim.pose(),
        replyAngle = heading(positions[other], positions[i]);
      for (const angle of [replyAngle, replyAngle + 0.16, replyAngle - 0.16]) {
        sim.reset(positions);
        sim.turn = other;
        sim.shoot({ angle: wrap(angle), power: 0.96, strike: 0 });
        while ((sim as Duel).phase === "moving") sim.step();
        if (sim.winner === other) {
          score -= 4;
          break;
        }
        if (sim.hit) score -= 0.18;
      }
    }
    sim.dispose();
    if (score > best) {
      best = score;
      result = shot;
    }
    if (score === 100) break;
  }
  return result;
}
