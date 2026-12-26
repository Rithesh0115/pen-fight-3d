import { heading, type Pose, type State } from "./duel";
import type { Kit } from "./spec";
export const ladder = [
  { name: "Isha", level: 0, role: "Class qualifier" },
  { name: "Dev", level: 1, role: "House semifinal" },
  { name: "Meera", level: 2, role: "House final" },
  { name: "Ravi", level: 3, role: "School champion" },
];
export const missions = [
  {
    name: "First contact",
    goal: "Hit the other pen and keep yours on the desk.",
  },
  {
    name: "Clear the lane",
    goal: "Move the eraser by 3 cm and keep your pen on the desk.",
  },
  { name: "Bank shot", goal: "Bounce off the rail, then hit the other pen." },
  {
    name: "One shot",
    goal: "Knock the red pen off in one flick and stay on the desk.",
  },
];
export function field(kit: Kit, count: number) {
  return Array.from({ length: count }, (_, i) =>
    i === 0 ? kit : { model: (i + 1) % 6, color: (kit.color + i) % 8 },
  );
}
export function startRing(i: number, n: number, r: number): Pose {
  const angle = (Math.PI * 2 * i) / n;
  return {
    p: { x: 2.23 * Math.sin(angle), y: r + 0.002, z: 1.24 * Math.cos(angle) },
    q: {
      x: 0,
      y: Math.sin((angle + Math.PI / 2) / 2),
      z: 0,
      w: Math.cos((angle + Math.PI / 2) / 2),
    },
  };
}
export function nearestTarget(s: State) {
  const origin = s.poses[s.turn];
  const opponents = s.poses.filter(
    (pose, i) => i !== s.turn && pose.p.y >= -0.44,
  );
  const distance = ({ p }: Pose) =>
    Math.hypot(p.x - origin.p.x, p.z - origin.p.z);
  return heading(
    origin,
    opponents.sort((a, b) => distance(a) - distance(b))[0] ?? origin,
  );
}
