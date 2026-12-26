import { Box3, Vector2, Vector3, MathUtils } from "three";

export const floor = -7.5;
export const limits = new Box3(
  new Vector3(-21.6, floor, -33.25),
  new Vector3(33.7, 26.68, 31.55),
);
export type Seat = { x: number; z: number; hero: boolean };
export type Space = { solids: Box3[]; seats: Seat[] };
export type Motion = "walk" | "fly" | "seated";
const { clamp, damp } = MathUtils;
const spawn = new Vector3(0, 8.3, 12.5);
const feetRadius = 1.42,
  lensRadius = 0.31;

// Separate the player controller from Rapier match bodies. Walkers use a
// vertical envelope and flyers use a small camera box. Resolve each axis so
// glancing motion slides along desks instead of stopping the player.
export function blocked(pos: Vector3, room: Space, walk: boolean) {
  const r = walk ? feetRadius : lensRadius;
  const low = walk ? floor + 0.08 : pos.y - r;
  if (
    pos.x - r < limits.min.x ||
    pos.x + r > limits.max.x ||
    pos.z - r < limits.min.z ||
    pos.z + r > limits.max.z ||
    pos.y + r > limits.max.y ||
    low < floor
  )
    return true;
  for (const { min, max } of room.solids) {
    if (
      low >= max.y ||
      pos.y + r <= min.y ||
      pos.x - r >= max.x ||
      pos.x + r <= min.x ||
      pos.z - r >= max.z ||
      pos.z + r <= min.z
    )
      continue;
    return true;
  }
  return false;
}
export function slide(
  pos: Vector3,
  delta: Vector3,
  room: Space,
  walk: boolean,
) {
  const steps = Math.max(1, Math.ceil(delta.length() / 0.22));
  for (let n = 0; n < steps; n++) {
    for (const a of ["x", "z", "y"] as const) {
      if (!delta[a]) continue;
      const old = pos[a];
      pos[a] += delta[a] / steps;
      if (blocked(pos, room, walk)) pos[a] = old;
    }
  }
}
export class Traveller {
  position = spawn.clone();
  velocity = new Vector3();
  direction = new Vector3();
  keys = new Set<string>();
  stick = new Vector2();
  mode: Motion = "walk";
  yaw = 0;
  tilt = -0.37;
  zoom = 1;
  lens = 1;
  boost = false;
  squat = false;
  lift = 0;
  jumpSpeed = 0;
  altitude = 0;
  eye = 15.8;
  targetEye = 15.8;
  anchor = spawn.clone();
  seat?: Seat;
  clear() {
    this.keys.clear();
    this.stick.set(0, 0);
    this.lift = 0;
    this.boost = this.squat = false;
    this.velocity.setScalar(0);
  }
  reset() {
    this.clear();
    this.altitude = this.jumpSpeed = 0;
    this.eye = this.targetEye = 15.8;
    this.position.copy(spawn);
    this.anchor.copy(spawn);
    this.zoom = this.lens = 1;
    this.yaw = 0;
    this.tilt = -0.37;
    this.seat = undefined;
    if (this.mode === "seated") this.mode = "walk";
  }
  look(dx: number, dy: number, sensitivity: number) {
    const factor = (0.0037 * sensitivity) / this.zoom;
    this.yaw -= dx * factor;
    this.tilt = clamp(this.tilt - dy * factor, -1.55, 1.55);
  }
  magnify(factor: number) {
    this.zoom = clamp(this.zoom * factor, 0.75, 2.8);
  }
  jump() {
    if (
      this.mode === "walk" &&
      this.altitude === 0 &&
      !this.squat &&
      !this.keys.has("KeyC")
    )
      this.jumpSpeed = 23;
  }
  nearest(room: Space) {
    let best: Seat | undefined,
      dist = 6.7;
    for (const s of room.seats) {
      const x = Math.abs(s.x - this.position.x),
        z = this.position.z - s.z;
      const d = Math.min(Math.hypot(x, z), Math.hypot(x, z - 4));
      if (d < dist) {
        dist = d;
        best = s;
      }
    }
    return best;
  }
  sit(seat: Seat) {
    this.clear();
    this.anchor.copy(this.position);
    this.seat = seat;
    this.mode = "seated";
    this.position.set(seat.x, 4.5, seat.z + 4.15);
    this.yaw = 0;
    this.tilt = -0.73;
    this.zoom = 1;
  }
  stand(room: Space) {
    this.clear();
    this.mode = "walk";
    this.seat = undefined;
    this.position.copy(this.anchor);
    this.position.y = floor + this.targetEye;
    this.eye = this.targetEye;
    if (blocked(this.position, room, true)) this.position.copy(spawn);
    this.jumpSpeed = this.altitude = 0;
    this.zoom = 1;
    this.tilt = -0.38;
  }
  flight() {
    if (this.mode === "walk") this.anchor.copy(this.position);
    this.clear();
    this.mode = "fly";
    this.seat = undefined;
  }
  step(dt: number, room: Space, speed: number, reduce: boolean) {
    const pos = this.position,
      prior = pos.clone(),
      lens = this.lens;
    this.lens = reduce ? this.zoom : damp(this.lens, this.zoom, 15, dt);
    if (Math.abs(this.zoom - this.lens) < 0.001) this.lens = this.zoom;
    if (this.mode === "seated") return lens !== this.lens;
    const held = (key: string) => Number(this.keys.has(key));
    const walk = this.mode === "walk";
    const forward = held("KeyW") - held("KeyS") - this.stick.y;
    const side = held("KeyD") - held("KeyA") + this.stick.x;
    const rise =
      this.lift + held("KeyE") + held("Space") - held("KeyQ") - held("KeyC");
    const pitch = walk ? 0 : this.tilt,
      cos = Math.cos(this.yaw),
      sin = Math.sin(this.yaw);
    const v = this.direction.set(
      side * cos - forward * sin * Math.cos(pitch),
      walk ? 0 : rise + forward * Math.sin(pitch),
      -side * sin - forward * cos * Math.cos(pitch),
    );
    const crouch = walk && (this.squat || held("KeyC"));
    v.clampLength(0, 1).multiplyScalar(
      speed *
        (walk ? 13 : 16) *
        (crouch
          ? 0.48
          : this.boost || held("ShiftLeft") || held("ShiftRight")
            ? 1.78
            : 1),
    );
    // Substeps keep acceleration and jump height stable on slow frames.
    for (let left = Math.min(dt, 0.15); left > 0; left -= 1 / 90) {
      const d = Math.min(left, 1 / 90);
      this.velocity.lerp(v, reduce ? 1 : 1 - Math.exp(-d * 15));
      if (this.velocity.lengthSq() < 0.0001) this.velocity.setScalar(0);
      const delta = this.velocity.clone().multiplyScalar(d);
      if (walk) {
        const goal = crouch ? 10.15 : this.targetEye;
        this.eye = reduce ? goal : damp(this.eye, goal, 17, d);
        if (Math.abs(this.eye - goal) < 0.002) this.eye = goal;
        this.jumpSpeed -= 62 * d;
        this.altitude = Math.max(0, this.altitude + this.jumpSpeed * d);
        if (this.altitude === 0) this.jumpSpeed = 0;
        delta.y = floor + this.eye + this.altitude - pos.y;
      }
      slide(pos, delta, room, walk);
    }
    return lens !== this.lens || !pos.equals(prior);
  }
}
