import {
  Duel,
  axis,
  clamp,
  hz,
  type Pose,
  type State,
  type Shot,
} from "./duel";
import { pens, type Kit } from "./spec";

export class Cup {
  winners: string[] = [];
  constructor(public entrants: string[]) {
    if (
      entrants.length !== 4 ||
      entrants.some((n) => !n.trim()) ||
      new Set(entrants.map((n) => n.trim().toLowerCase())).size !== 4
    )
      throw Error("Enter four distinct names");
  }
  get label() {
    return ["Semifinal 1", "Semifinal 2", "Final", "Champion"][
      this.winners.length
    ];
  }
  get pair() {
    return this.winners.length < 2
      ? this.entrants.slice(
          2 * this.winners.length,
          2 * this.winners.length + 2,
        )
      : this.winners.slice(0, 2);
  }
  record(winner: number) {
    if (this.winners.length >= 3 || (winner !== 0 && winner !== 1))
      return false;
    this.winners.push(this.pair[winner]);
    return true;
  }
}

export const targets = [
  { x: -2.15, z: -0.86, color: 0xffba52 },
  { x: 0.08, z: -0.06, color: 0x53eacf },
  { x: 2.15, z: 0.96, color: 0xfd8499 },
];
// Each chalk stick is vertical. Use the nearest point on the round-ended
// barrel, so grazing a target with the spinning tip counts too.
export function strikesChalk(pose: Pose, kit: Kit, i: number) {
  const { x, z } = targets[i],
    a = axis(pose.q),
    { length, r } = pens[kit.model];
  const half = length / 2 - r;
  const along = clamp(
    ((x - pose.p.x) * a.x + (z - pose.p.z) * a.z) /
      Math.max(1e-8, a.x * a.x + a.z * a.z),
    -half,
    half,
  );
  const y = pose.p.y + a.y * along;
  return (
    y >= -r &&
    y <= 0.31 + r &&
    Math.hypot(x - pose.p.x - a.x * along, z - pose.p.z - a.z * along) <=
      0.075 + r
  );
}

export function predict(state: State, shot: Shot) {
  const preview = new Duel("Practice", state.kits, state.poses);
  const paths: Pose["p"][][] = [[], []];
  try {
    if (!preview.shoot(shot)) return paths;
    while (preview.phase === "moving") {
      preview.step();
      if (preview.ticks % 3 === 0 || preview.ticks === 1)
        preview.pose().forEach(({ p }, i) => {
          const last = paths[i].at(-1);
          if (
            p.y >= 0 &&
            (!last || Math.hypot(p.x - last.x, p.z - last.z) > 0.085)
          )
            paths[i].push(p);
        });
    }
    return paths;
  } finally {
    preview.dispose();
  }
}

// One bounded local shot at 120 Hz. The camera and the replay player never
// feed poses back into Rapier. A negative break time means a previous shot.
export class Highlight {
  poses: Pose[][] = [];
  broken: number[] = [];
  fall?: { index: number; tick: number };
  constructor(start: Pose[], previous: number[] = []) {
    this.poses.push(start);
    this.broken = targets.map((_, i) =>
      previous[i] !== undefined && previous[i] !== Infinity
        ? -Infinity
        : Infinity,
    );
  }
  record(poses: Pose[], kits: Kit[], chalk: boolean) {
    const tick = this.poses.length;
    this.poses.push(poses);
    poses.forEach((pose, i) => {
      if (!this.fall && this.poses[0][i].p.y >= -0.08 && pose.p.y < -0.08)
        this.fall = { index: i, tick };
      if (chalk)
        this.broken.forEach((t, j) => {
          if (t === Infinity && strikesChalk(pose, kits[i], j))
            this.broken[j] = tick;
        });
    });
  }
  get duration() {
    return (this.poses.length - 1) / hz;
  }
  sample(seconds: number) {
    return this.poses[
      clamp(Math.round(seconds * hz), 0, this.poses.length - 1)
    ];
  }
}
