import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import * as T from "three";
import { colors, pens, Kit } from "../game/spec";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Art } from "./surfaces";
export function makePen(kit: Kit, quality: number) {
  const type = kit.model,
    s = pens[type],
    root = new T.Group();
  const segments = [14, 24, 32, 48][quality];
  const gel = type === 1,
    nib = type === 2,
    lead = type === 3,
    felt = type === 4,
    roller = type === 5;
  const col = colors[kit.color];
  const finish = (color: string, metalness: number, roughness: number) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const shell = finish(col, roller || nib ? 0.54 : 0.14, 0.225),
    rubber = finish(col, 0, 0.64),
    steel = finish(nib ? "#ffd683" : "#eef3ff", 0.93, 0.17),
    ink = finish("#101728", 0.22, 0.32);
  rubber.color.multiplyScalar(0.54);
  const sleeve = finish("#c7deff", 0.22, 0.16);
  sleeve.transparent = true;
  sleeve.opacity = 0.32;
  sleeve.depthWrite = false;
  sleeve.side = T.DoubleSide;
  const mesh = (
    geom: T.BufferGeometry,
    material: T.Material,
    x: number,
    y = 0,
    z = 0,
  ) => {
    const part = new T.Mesh(geom, material);
    part.position.set(x, y, z);
    root.add(part);
    return part;
  };
  // X coordinates are fractions of barrel length. Radii are multiples of grip radius.
  function lathe(
    from: number,
    to: number,
    r1: number,
    r2: number,
    m: T.Material,
    facets = segments,
  ) {
    const g = new T.CylinderGeometry(
      r2 * s.r,
      r1 * s.r,
      (to - from) * s.length,
      facets,
    );
    return mesh(g.rotateZ(-Math.PI / 2), m, ((from + to) * s.length) / 2);
  }
  const band = (x: number, w: number, r: number, m: T.Material) =>
    lathe(x, x + w, r, r, m);
  lathe(
    -0.442,
    0.119,
    0.893,
    0.94,
    gel || type === 0 ? sleeve : shell,
    lead ? 8 : segments,
  );
  if (type === 0 || gel) {
    // A visible refill tube, feed coupler and fine steel compression spring.
    band(-0.43, 0.52, 0.274, ink);
    band(0.018, 0.066, 0.54, steel);
    if (quality > 0) {
      const helix = Array.from(
        { length: 97 },
        (_, n) =>
          new T.Vector3(
            (-0.04 + n * 0.00067) * s.length,
            0.59 * s.r * Math.sin(n * 0.52),
            0.59 * s.r * Math.cos(n * 0.52),
          ),
      );
      mesh(
        new T.TubeGeometry(new T.CatmullRomCurve3(helix), 96, 0.0023, 5),
        steel,
        0,
      );
    }
  }
  if (gel) {
    band(-0.44, 0.119 + 0.44, 0.32, shell);
    band(-0.41, 0.28, 0.375, ink);
    band(-0.14, 0.23, 0.44, shell);
  }
  lathe(-0.466, -0.438, 0.78, 0.91, shell);
  if (lead || gel || type === 0) {
    band(-0.493, 0.03, 0.59, lead ? steel : shell);
    lathe(-0.5, -0.493, 0.48, 0.59, steel);
  } else lathe(-0.5, -0.465, 0.46, 0.81, shell);
  band(-0.44, 0.014, 0.944, steel);
  band(-0.426, 0.018, 0.96, shell);
  band(0.098, 0.021, 0.98, steel);
  band(0.122, 0.01, 0.96, ink);
  if (nib) {
    lathe(0.13, 0.319, 0.97, 0.71, ink);
    band(0.31, 0.012, 0.79, steel);
    const shape = new T.Shape();
    shape.moveTo(0, -s.r * 0.64);
    shape.lineTo(0.08, -s.r * 0.91);
    shape.lineTo(0.177 * s.length, 0);
    shape.lineTo(0.08, s.r * 0.91);
    shape.lineTo(0, s.r * 0.64);
    shape.closePath();
    const g = new T.ExtrudeGeometry(shape, {
      depth: 0.012,
      bevelSegments: 2,
      bevelSize: 0.003,
      bevelThickness: 0.002,
    });
    g.rotateX(-Math.PI / 2);
    mesh(g, steel, 0.322 * s.length);
    mesh(new T.SphereGeometry(0.011), ink, 0.386 * s.length, 0.014);
    mesh(new T.BoxGeometry(0.165, 0.003, 0.003), ink, 0.44 * s.length, 0.016);
  } else {
    const end = felt ? 0.415 : 0.36;
    lathe(0.13, end, 0.99, lead ? 0.91 : 0.965, felt ? shell : rubber);
    for (let i = 0; i < (felt ? 4 : lead ? 19 : 10); i++) {
      const t = 0.144 + i * (felt ? 0.012 : lead ? 0.011 : 0.021);
      band(t, lead ? 0.003 : 0.008, 1.004, lead ? steel : felt ? ink : rubber);
    }
    band(end, 0.012, 0.975, steel);
    if (felt) {
      lathe(0.427, 0.46, 0.92, 0.43, shell);
      lathe(0.46, 0.5, 0.4, 0.18, ink);
    } else {
      lathe(0.372, lead ? 0.435 : 0.464, 0.91, lead ? 0.38 : 0.211, steel);
      if (lead) band(0.435, 0.044, 0.18, steel);
      lathe(lead ? 0.479 : 0.464, 0.5, lead ? 0.055 : 0.192, 0.042, ink);
    }
  }
  const clipLength = (felt ? 0.21 : 0.268) * s.length;
  const clipM = gel || felt ? shell : steel;
  mesh(
    new RoundedBoxGeometry(clipLength, 0.018, 0.042, 2, 0.008),
    clipM,
    -0.426 * s.length + clipLength / 2,
    s.r * 1.29,
    0.012,
  );
  mesh(
    new RoundedBoxGeometry(0.036, 0.045, 0.042, 2, 0.009),
    clipM,
    -0.413 * s.length,
    s.r * 1.06,
    0.012,
  );
  mesh(
    new T.SphereGeometry(0.019, 12, 8),
    clipM,
    -0.426 * s.length + clipLength - 0.021,
    s.r * 1.08,
    0.012,
  );
  if (roller || nib) {
    band(-0.389, 0.006, 0.934, steel);
    band(0.081, 0.007, 0.96, steel);
  }
  if (quality > 0) {
    const accent = finish(nib ? "#efba73" : "#cbd3df", 0.8, 0.21);
    for (const x of [-0.388, -0.361, 0.088]) band(x, 0.004, 0.946, accent);
    if (!nib && !felt)
      mesh(
        new T.SphereGeometry(lead ? 0.003 : 0.006, 12, 8),
        steel,
        0.497 * s.length,
      );
    for (let i = 0; i < 4; i++)
      band(0.133 + i * 0.009, 0.004, 0.986, i % 2 ? ink : steel);
  }
  // A draw per finish instead of a draw per groove, trim ring or clip.
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  for (const part of [...root.children] as T.Mesh<
    T.BufferGeometry,
    T.Material
  >[]) {
    if (part.material.transparent) continue;
    const pieces = batches.get(part.material) ?? [];
    part.updateMatrix();
    part.geometry.applyMatrix4(part.matrix);
    pieces.push(
      part.geometry.index ? part.geometry.toNonIndexed() : part.geometry,
    );
    batches.set(part.material, pieces);
    root.remove(part);
  }
  for (const [material, pieces] of batches) {
    const geometry = mergeGeometries(pieces);
    mesh(geometry, material, 0);
    pieces.forEach((p) => p.dispose());
  }
  return root;
}
export function makeShadow(art: Art) {
  const group = new T.Group();
  for (let i = 0; i < 2; i++) {
    const m = new T.MeshBasicMaterial({
      map: art.shade,
      transparent: true,
      depthWrite: false,
      opacity: i ? 0.85 : 0.54,
    });
    const o = new T.Mesh(
      new T.PlaneGeometry(i ? 1.86 : 2.05, i ? 0.176 : 0.314).rotateX(
        -Math.PI / 2,
      ),
      m,
    );
    o.position.set(i ? 0 : 0.056, 0.003, i ? 0 : 0.043);
    group.add(o);
  }
  return group;
}
