import * as T from "three";
import { type Pose, type Shot, type State, hz, clamp } from "../game/duel";
import { predict, targets, type Highlight } from "../game/highlights";
import { strikeAt } from "./controls";

function makeHand() {
  const palm = new T.Group(),
    finger = new T.Group();
  const skin = new T.MeshStandardMaterial({ color: 0xbf7650, roughness: 0.73 });
  const nail = new T.MeshStandardMaterial({ color: 0xe6ac8b, roughness: 0.4 });
  const joint = new T.SphereGeometry(1, 16, 12);
  function pad(
    parent: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
    mat = skin,
  ) {
    const piece = new T.Mesh(joint, mat);
    piece.position.set(x, y, z);
    piece.scale.set(w, h, d);
    piece.rotation.z = tilt;
    parent.add(piece);
  }
  // The cuff, wrist and palm share a local forward axis with the shot.
  pad(palm, -1.19, 0.39, 0.18, 0.61, 0.19, 0.34, -0.25);
  pad(palm, -1.73, 0.54, 0.17, 0.5, 0.19, 0.26, -0.32);
  const cuff = new T.Mesh(
    new T.CylinderGeometry(0.276, 0.3, 0.77, 24),
    new T.MeshStandardMaterial({ color: 0x254262, roughness: 0.86 }),
  );
  cuff.position.set(-2.02, 0.64, 0.17);
  cuff.rotation.z = 1.23;
  palm.add(cuff);
  for (let i = 0; i < 3; i++) {
    const z = 0.09 + i * 0.166;
    pad(palm, -0.74 - i * 0.055, 0.28, z, 0.239, 0.096, 0.1, -0.53);
    pad(palm, -0.61 - i * 0.055, 0.182, z, 0.1, 0.137, 0.092, 0.05);
    pad(palm, -0.72 - i * 0.055, 0.113, z, 0.16, 0.082, 0.083, 0.19);
  }
  pad(palm, -1.07, 0.275, -0.068, 0.32, 0.14, 0.17, -0.32);
  pad(palm, -0.79, 0.194, -0.178, 0.219, 0.103, 0.104, -0.31);
  pad(palm, -0.604, 0.14, -0.204, 0.155, 0.087, 0.094, -0.12);
  pad(palm, -0.539, 0.207, -0.225, 0.078, 0.022, 0.053, -0.19, nail);
  palm.add(finger);
  finger.position.set(-0.847, 0.29, -0.048);
  pad(finger, 0.165, -0.045, 0, 0.236, 0.098, 0.095, -0.28);
  pad(finger, 0.443, -0.143, 0, 0.181, 0.081, 0.085, -0.39);
  pad(finger, 0.641, -0.211, 0, 0.132, 0.074, 0.078, -0.2);
  pad(finger, 0.682, -0.153, 0, 0.061, 0.016, 0.051, -0.17, nail);
  const knuckle = new T.Group();
  knuckle.position.set(0.322, -0.092, 0);
  finger.add(knuckle);
  for (const piece of finger.children.slice(1, 4)) {
    piece.position.sub(knuckle.position);
    knuckle.add(piece);
  }
  const seam = new T.Mesh(
    new T.TorusGeometry(0.272, 0.011, 6, 24),
    new T.MeshStandardMaterial({ color: 0x88b6d3 }),
  );
  seam.position.set(-1.71, 0.53, 0.17);
  seam.rotation.set(0, Math.PI / 2, -0.34, "ZYX");
  palm.add(seam);
  return { palm, finger, knuckle };
}

export class ShotEffects {
  root = new T.Group();
  hand = makeHand();
  shadow = new T.Mesh(
    new T.CircleGeometry(1, 20).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0x240d09,
      opacity: 0.2,
      transparent: true,
      depthWrite: false,
    }),
  );
  trails = [0x89ffec, 0xffc66c].map((color) => {
    const mesh = new T.InstancedMesh(
      new T.SphereGeometry(0.025, 8, 6),
      new T.MeshBasicMaterial({ color }),
      201,
    );
    mesh.frustumCulled = false;
    return mesh;
  });
  sticks = targets.map(({ x, z, color }) => {
    const root = new T.Group();
    root.position.set(x, 0, z);
    const mat = new T.MeshStandardMaterial({ color, roughness: 0.95 });
    for (let i = 0; i < 5; i++)
      root.add(
        new T.Mesh(new T.CylinderGeometry(0.075, 0.075, 0.062, 12), mat),
      );
    return root;
  });
  constructor() {
    this.root.add(this.hand.palm, this.shadow, ...this.trails, ...this.sticks);
    this.root.children.forEach((child) => (child.visible = false));
  }
  poseHand(poses: Pose[], index: number, model: number, shot: Shot, t: number) {
    const { palm, finger } = this.hand;
    palm.visible = this.shadow.visible = t >= -0.2 && t < 0.17;
    if (!palm.visible) return;
    const at = strikeAt(poses[index], model, shot.strike);
    const pull = clamp(-t / 0.2, 0, 1),
      lift = clamp(t / 0.17, 0, 1);
    palm.rotation.y = -shot.angle;
    palm.position.copy(at);
    palm.position.y =
      Math.max(0, at.y - 0.06) + pull * 0.25 + lift * lift * 0.69;
    palm.translateX(-pull * 0.38 - lift * lift * 0.8);
    finger.rotation.z = 0.21 * lift - 0.12 * pull;
    this.hand.knuckle.rotation.z = -0.57 * pull * pull + 0.12 * lift;
    palm.rotation.x = 0.12 * pull - 0.1 * lift;
    this.shadow.position.copy(palm.position);
    this.shadow.position.y = 0.005;
    this.shadow.rotation.y = palm.rotation.y;
    this.shadow.translateX(-1);
    this.shadow.scale.set(0.86, 1, 0.38);
    this.shadow.material.opacity = 0.2 * (1 - Math.max(lift, pull));
  }
  lastPreview = "";
  preview(state: State, shot: Shot, enabled: boolean) {
    this.trails.forEach((t) => (t.visible = enabled));
    if (!enabled) return;
    const key = JSON.stringify([state.poses, state.kits, shot]);
    if (key === this.lastPreview) return;
    this.lastPreview = key;
    const transform = new T.Matrix4();
    predict(state, shot).forEach((points, i) => {
      const mesh = this.trails[i];
      mesh.count = points.length;
      points.forEach((p, n) =>
        mesh.setMatrixAt(n, transform.makeTranslation(p.x, 0.019, p.z)),
      );
      mesh.instanceMatrix.needsUpdate = true;
    });
  }
  chalk(
    enabled: boolean,
    recording: Highlight | undefined,
    time: number,
    reduce: boolean,
  ) {
    this.sticks.forEach((group, i) => {
      const breakTick = recording?.broken[i] ?? Infinity;
      const age = time - breakTick / hz;
      group.visible = enabled && age < 0.72 && (!reduce || age < 0);
      if (!group.visible) return;
      group.children.forEach((chip, j) => {
        const t = Math.max(0, age),
          a = j * 2.4 + i * 1.22;
        const dist = (0.26 + j * 0.105) * (1 - Math.exp(-6 * t));
        const y = (j + 0.5) * 0.062 + (4 + j * 0.48) * t - 16 * t * t;
        chip.position.set(
          dist * Math.cos(a),
          Math.max(0.058, y),
          dist * Math.sin(a),
        );
        if (age < 0) chip.position.y = (j + 0.5) * 0.062;
        chip.rotation.set(t * (5 + j), a, t * (9 - j));
        chip.scale.setScalar(clamp((0.72 - t) * 5, 0, 1));
      });
    });
  }
}

export function trainingProps() {
  const eraser = new T.Group();
  const box = (w: number, h: number, d: number, c: string) => {
    const mesh = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshStandardMaterial({ color: c, roughness: 0.66 }),
    );
    return mesh;
  };
  const rubber = box(0.58, 0.23, 0.32, "#fb9272"),
    wrap = box(0.32, 0.234, 0.325, "#183660");
  eraser.add(rubber, wrap);
  for (const x of [-0.125, 0.125]) {
    const strip = box(0.015, 0.236, 0.327, "#ffd887");
    strip.position.x = x;
    eraser.add(strip);
  }
  const rail = box(5.9, 0.32, 0.128, "#eab44b");
  rail.position.set(0, 0.16, -1.83);
  const insert = box(5.8, 0.014, 0.038, "#233849");
  insert.position.y = 0.16;
  rail.add(insert);
  eraser.visible = rail.visible = false;
  return { eraser, rail };
}
