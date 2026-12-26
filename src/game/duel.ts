import R from "@dimforge/rapier3d-compat";
import { pens, Kit, defaults } from "./spec";
export const boot = R.init();
export const hz = 120;
export type Shot = { angle: number; power: number; strike: number };
export const abilities = [
  { name: "Boost", cost: 0, factor: 1.18, description: "18% more speed" },
  { name: "Turbo", cost: 1, factor: 1.32, description: "32% more speed" },
  {
    name: "Brake",
    cost: 3,
    factor: 0.72,
    description: "28% less speed for short shots",
  },
];
export function equipped(index: number, points: number) {
  return abilities[index]?.cost <= points ? index : 0;
}
export type Mode = "Solo" | "Local" | "Online" | "Practice" | "Arcade";
export type Phase = "aim" | "moving" | "round" | "finished";
export type Pose = {
  p: { x: number; y: number; z: number };
  q: { x: number; y: number; z: number; w: number };
};
export const clamp = (v: number, a: number, b: number) =>
  Math.max(a, Math.min(b, v));
export function validShot(s: Shot) {
  return (
    !!s &&
    Number.isFinite(s.angle) &&
    Math.abs(s.angle) <= Math.PI &&
    Number.isFinite(s.power) &&
    s.power >= 0.05 &&
    s.power <= 1 &&
    Number.isFinite(s.strike) &&
    Math.abs(s.strike) <= 1
  );
}
export function axis({ x, y, z, w }: Pose["q"]) {
  return {
    x: 1 - 2 * (y * y + z * z),
    y: 2 * (x * y + w * z),
    z: 2 * (x * z - w * y),
  };
}
export function initial(i: number, r: number): Pose {
  const a = i ? Math.PI + 0.27 : 0.24;
  return {
    p: { x: i ? 1 : -1, y: r + 0.002, z: i ? -0.72 : 0.72 },
    q: { x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) },
  };
}
export function heading(a: Pose, b: Pose) {
  return Math.atan2(b.p.z - a.p.z, b.p.x - a.p.x);
}
const zero = { x: 0, y: 0, z: 0 };
export class Duel {
  world = new R.World({ x: 0, y: -98.1, z: 0 });
  queue = new R.EventQueue(true);
  bodies: R.RigidBody[] = [];
  score = [0, 0];
  turn = 0;
  round = 1;
  serial = 0;
  phase: Phase = "aim";
  winner = -1;
  ticks = 0;
  quiet = 0;
  hit = false;
  contact = false;
  boosts = [true, true];
  constructor(
    public mode: Mode,
    public kits: Kit[] = defaults,
    poses?: Pose[],
  ) {
    this.world.timestep = 1 / hz;
    this.world.numSolverIterations = 8;
    this.world.maxCcdSubsteps = 4;
    this.world.createCollider(
      R.ColliderDesc.cuboid(3.2, 0.16, 2.1)
        .setTranslation(0, -0.16, 0)
        .setFriction(0.24)
        .setRestitution(0.08),
    );
    this.bodies = kits.map(({ model }, i) => {
      const { r, length, g, mu, bias } = pens[model],
        mass = g / 1000;
      const b = this.world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setCcdEnabled(true)
          .setAngularDamping(2.45)
          .setLinearDamping(0.47),
      );
      const v = Math.SQRT1_2;
      this.world.createCollider(
        R.ColliderDesc.capsule(length / 2 - r, r)
          .setRotation({ x: 0, y: 0, z: -v, w: v })
          .setMass(0)
          .setRestitution(0.52)
          .setFriction(mu)
          .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS),
        b,
      );
      const cross = mass * ((length * length) / 12 + (r * r) / 4);
      b.setAdditionalMassProperties(
        mass,
        { x: bias, y: 0, z: 0 },
        { x: mass * r * r * 0.5, y: cross, z: cross },
        { ...zero, w: 1 },
        true,
      );
      b.recomputeMassPropertiesFromColliders();
      return b;
    });
    this.reset(poses);
  }
  reset(poses?: Pose[]) {
    this.phase = "aim";
    this.winner = -1;
    this.boosts = [true, true];
    this.hit = false;
    this.contact = false;
    this.bodies.forEach((b, i) => {
      const { p, q } = poses?.[i] ?? initial(i, pens[this.kits[i].model].r);
      b.setTranslation(p, true);
      b.setRotation(q, true);
      b.setLinvel(zero, true);
      b.setAngvel(zero, true);
    });
  }
  pose() {
    return this.bodies.map((b) => ({
      p: { ...b.translation() },
      q: { ...b.rotation() },
    }));
  }
  snapshot() {
    return {
      poses: this.pose(),
      score: [...this.score],
      turn: this.turn,
      round: this.round,
      phase: this.phase,
      winner: this.winner,
      serial: this.serial,
      kits: this.kits,
      boosts: [...this.boosts],
      hit: this.hit,
      contact: this.contact,
    };
  }
  shoot(s: Shot, boost = false, ability = 0) {
    if (
      this.phase !== "aim" ||
      !validShot(s) ||
      (boost && (this.mode !== "Arcade" || !this.boosts[this.turn]))
    )
      return false;
    const b = this.bodies[this.turn],
      p = b.translation(),
      a = axis(b.rotation());
    const off = s.strike * pens[this.kits[this.turn].model].length * 0.41;
    const factor =
      this.turn === 0 ? (abilities[ability]?.factor ?? 1.18) : 1.18;
    const speed =
      18 * s.power * (boost ? factor : 1) * Math.sqrt(0.012 / b.mass());
    if (boost) this.boosts[this.turn] = false;
    const impulse = b.mass() * speed;
    b.applyImpulseAtPoint(
      { x: Math.cos(s.angle) * impulse, y: 0, z: Math.sin(s.angle) * impulse },
      { x: p.x + a.x * off, y: p.y + a.y * off, z: p.z + a.z * off },
      true,
    );
    this.phase = "moving";
    this.serial++;
    this.ticks = this.quiet = 0;
    this.hit = this.contact = false;
    return true;
  }
  step() {
    if (this.phase !== "moving") return;
    this.world.step(this.queue);
    this.ticks++;
    this.queue.drainCollisionEvents((a, b, on) => {
      if (!on) return;
      const c = this.world.getCollider(a).parent(),
        d = this.world.getCollider(b).parent();
      if (c && d) this.hit = true;
      else if (this.ticks > 5) this.contact = true;
    });
    let still = true;
    const out = this.bodies.map((b) => {
      const p = b.translation(),
        v = b.linvel(),
        w = b.angvel();
      if (p.y < -0.44) return true;
      if (
        Math.hypot(v.x, v.z) > 0.06 ||
        Math.abs(v.y) > 0.12 ||
        Math.abs(w.y) > 0.14
      )
        still = false;
      // Rolling resistance for the rounded grip, independent of render cadence.
      if (p.y >= 0 && p.y < 0.095) {
        const sp = Math.hypot(v.x, v.z);
        if (sp > 0.001) {
          const k = Math.max(0, 1 - 2.5 / hz / sp);
          b.setLinvel({ x: v.x * k, y: v.y, z: v.z * k }, true);
        }
      }
      return false;
    });
    this.quiet = still ? this.quiet + 1 : 0;
    if ((this.quiet < 18 || this.ticks < 30) && this.ticks < 5 * hz) return;
    this.bodies.forEach((b) => {
      b.setLinvel(zero, true);
      b.setAngvel(zero, true);
    });
    if (out.some(Boolean)) {
      this.winner = out[0] === out[1] ? -1 : out[0] ? 1 : 0;
      if (this.winner >= 0) this.score[this.winner]++;
      this.phase =
        this.mode !== "Practice" && this.score.includes(3)
          ? "finished"
          : "round";
    } else {
      this.turn = this.mode === "Practice" ? 0 : 1 - this.turn;
      this.phase = "aim";
    }
  }
  next() {
    if (this.phase !== "round") return false;
    this.round++;
    this.turn = this.mode === "Practice" ? 0 : (this.round - 1) % 2;
    this.reset();
    return true;
  }
  dispose() {
    this.queue.free();
    this.world.free();
  }
}
export type State = ReturnType<Duel["snapshot"]>;
