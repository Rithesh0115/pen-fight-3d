import * as T from "three";
import { Stage } from "./stage";
import { Pose, Shot, axis, clamp } from "../game/duel";
import { pens } from "../game/spec";
export function strikeAt(pose: Pose, model: number, fraction: number) {
  const a = axis(pose.q);
  return new T.Vector3()
    .copy(pose.p)
    .addScaledVector(
      new T.Vector3().copy(a),
      fraction * pens[model].length * 0.41,
    );
}
export function aimGuide() {
  const root = new T.Group(),
    mint = new T.MeshBasicMaterial({
      color: "#43ffdc",
      depthTest: false,
      transparent: true,
      opacity: 0.95,
    });
  const line = new T.Mesh(new T.BoxGeometry(1, 0.007, 0.018), mint);
  const tip = new T.Mesh(
    new T.ConeGeometry(0.055, 0.135, 12).rotateZ(-Math.PI / 2),
    mint,
  );
  const ring = new T.Mesh(
    new T.RingGeometry(0.108, 0.125, 36).rotateX(-Math.PI / 2),
    mint,
  );
  root.add(line, tip, ring);
  return {
    root,
    set(at: T.Vector3, shot: Shot) {
      const d = 0.38 + shot.power * 1.49;
      root.position.copy(at);
      root.position.y = 0.092;
      root.rotation.y = -shot.angle;
      line.scale.x = d - 0.15;
      line.position.x = 0.15 + (d - 0.15) / 2;
      tip.position.x = d + 0.048;
    },
  };
}
type Target = { pose: Pose; model: number; shot: Shot };
export function controls(
  stage: Stage,
  active: () => Target | null,
  update: (s: Shot) => void,
  fire: () => void,
  rotate: (dx: number, dy: number, dz: number) => void,
  mode: () => "travel" | "orbit" | "aim" | "other",
  navigate: (dx: number, dy: number, zoom: number) => void,
) {
  const canvas = stage.canvas;
  let drag: null | {
    id: number;
    x: number;
    y: number;
    start: T.Vector3;
    target: Target | null;
  } = null;
  // A pointer belongs to a camera gesture or a shot for its whole lifetime.
  // Once a second finger arrives no release in that sequence can fire.
  const points = new Map<number, T.Vector2>();
  let cameraGesture = false;
  let original: Shot | undefined;
  const abandonShot = () => {
    if (original && drag?.target && active()?.pose === drag.target.pose)
      update(original);
    original = undefined;
    drag = null;
  };
  const reset = () => {
    abandonShot();
    cameraGesture = false;
    points.clear();
  };
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointerdown = (e) => {
    const m = mode();
    if (m !== "other") {
      if (e.button !== 0 && e.button !== 2) return;
      canvas.setPointerCapture(e.pointerId);
      points.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
      if (m !== "aim" || points.size > 1 || e.button === 2 || cameraGesture) {
        abandonShot();
        cameraGesture = true;
        return;
      }
    }
    if (e.button !== 0 || drag) return;
    if (m === "aim" && stage.custom) stage.holdMatchView();
    if (stage.moving) return;
    const target = active();
    if (!target && stage.view !== "inspect") return;
    const start = stage.ray(e.clientX, e.clientY, target?.pose.p.y);
    if (!start) return;
    original = target?.shot;
    if (target) {
      const { pose, model } = target,
        d = axis(pose.q);
      const rel = start.clone().sub(pose.p);
      const t = rel.x * d.x + rel.z * d.z;
      if (
        Math.abs(t) < pens[model].length * 0.6 &&
        Math.abs(rel.x * d.z - rel.z * d.x) < 0.29
      ) {
        const strike = clamp(t / (pens[model].length * 0.41), -1, 1);
        target.shot = { ...target.shot, strike };
        update(target.shot);
      }
    }
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start, target };
  };
  const move = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return false;
    const { target, start, x, y } = drag;
    if (!target) {
      rotate(e.clientX - x, e.clientY - y, 0);
      drag.x = e.clientX;
      drag.y = e.clientY;
      return false;
    }
    if (stage.moving || active()?.pose !== target.pose) return false;
    const point = stage.ray(e.clientX, e.clientY, target.pose.p.y);
    if (!point || Math.hypot(e.clientX - x, e.clientY - y) < 10) return false;
    const delta = start.clone().sub(point);
    update({
      ...target.shot,
      angle: Math.atan2(delta.z, delta.x),
      power: clamp(delta.length() / 1.62, 0.05, 1),
    });
    return true;
  };
  canvas.onpointermove = (e) => {
    if (!cameraGesture) {
      if (drag && e.buttons !== 1) {
        abandonShot();
        if (mode() === "aim" && e.buttons & 2) {
          cameraGesture = true;
          points.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
        }
        return;
      }
      move(e);
      return;
    }
    const p = points.get(e.pointerId);
    if (!p || document.pointerLockElement === canvas) return;
    const other = [...points.values()].find((a) => a !== p);
    const dist = other ? other.distanceTo(p) : 0;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.set(e.clientX, e.clientY);
    navigate(
      dx / points.size,
      dy / points.size,
      other && dist > 5
        ? Math.max(0.6, Math.min(1.6, other.distanceTo(p) / dist))
        : 1,
    );
  };
  canvas.onclick = (e) => {
    if (
      mode() === "travel" &&
      e.pointerType === "mouse" &&
      !document.pointerLockElement &&
      canvas.requestPointerLock
    ) {
      try {
        canvas.requestPointerLock()?.catch(() => {});
      } catch {}
    }
  };
  canvas.onmousemove = (e) => {
    if (document.pointerLockElement === canvas && mode() === "travel")
      navigate(e.movementX, e.movementY, 1);
  };
  canvas.onpointerup = (e) => {
    points.delete(e.pointerId);
    if (cameraGesture || e.button !== 0) {
      if (!points.size) reset();
      return;
    }
    if (!drag || drag.id !== e.pointerId) return;
    original = undefined;
    if (move(e)) fire();
    else if (drag.target && active()) {
      const { pose, model, shot } = drag.target;
      const rel = drag.start.clone().sub(strikeAt(pose, model, shot.strike));
      if (rel.length() > 0.35)
        update({ ...shot, angle: Math.atan2(rel.z, rel.x) });
    }
    drag = null;
  };
  canvas.onpointercancel = reset;
  canvas.onlostpointercapture = (e) => {
    if (points.has(e.pointerId) || drag?.id === e.pointerId) reset();
  };
  canvas.onwheel = (e) => {
    if (stage.view === "inspect") {
      e.preventDefault();
      rotate(0, 0, -e.deltaY * 0.001);
    } else if (mode() !== "other") {
      e.preventDefault();
      reset();
      navigate(
        0,
        0,
        Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -320, 320) * 0.0016),
      );
    }
  };
  return reset;
}
