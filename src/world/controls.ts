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
) {
  const canvas = stage.canvas;
  let drag: null | {
    id: number;
    x: number;
    y: number;
    start: T.Vector3;
    target: Target | null;
  } = null;
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || drag || stage.moving) return;
    const target = active();
    if (!target && stage.view !== "inspect") return;
    const start = stage.ray(e.clientX, e.clientY, target?.pose.p.y);
    if (!start) return;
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
    if (!active()) return false;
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
  canvas.onpointermove = move;
  canvas.onpointerup = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    if (move(e)) fire();
    else if (drag.target && active()) {
      const { pose, model, shot } = drag.target;
      const rel = drag.start.clone().sub(strikeAt(pose, model, shot.strike));
      if (rel.length() > 0.35)
        update({ ...shot, angle: Math.atan2(rel.z, rel.x) });
    }
    drag = null;
  };
  canvas.onpointercancel = canvas.onlostpointercapture = () => {
    drag = null;
  };
  canvas.onwheel = (e) => {
    if (stage.view === "inspect") {
      e.preventDefault();
      rotate(0, 0, -e.deltaY * 0.001);
    }
  };
  return () => {
    drag = null;
  };
}
