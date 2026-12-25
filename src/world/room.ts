import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Art, random } from "./surfaces";

export function classroom(
  art: Art,
  room: number,
  time: number,
  quality: number,
) {
  const scene = new T.Scene(),
    rng = random(112);
  const lab = room === 2,
    old = room === 0,
    wet = time === 2;
  const mat = (color: string, roughness = 0.7, metalness = 0, extra = {}) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, ...extra });
  const metal = mat(lab ? "#79908f" : "#2c3132", 0.44, 0.68),
    timber = mat(old ? "#c3bdb8" : "#fff2ca", 0.65, 0, { map: art.wood }),
    ivory = mat("#fff3d4"),
    trim = old ? timber : metal;
  const wall = mat(old ? "#ebddca" : lab ? "#acd4d8" : "#faf8ef", 0.9, 0, {
    map: art.plaster,
  });
  const desk = mat(
    lab ? "#344952" : old ? "#dfd0bb" : "#ffedcb",
    lab ? 0.35 : 0.82,
    0.02,
    {
      map: lab ? null : art.wood,
      roughnessMap: art.rough,
      normalMap: art.normal,
      normalScale: new T.Vector2(0.62, 0.62),
    },
  );
  const leg = mat("#232a2d", 0.5, 0.61),
    chair = old ? timber : mat(lab ? "#4c8c85" : "#175c79");
  const batches = new Map<T.Material, Map<T.BufferGeometry, T.Matrix4[]>>();
  const cube = new T.BoxGeometry(),
    round = new RoundedBoxGeometry(1, 1, 1, 1, 0.077),
    rod = new T.CylinderGeometry(0.5, 0.5, 1, 16);
  function add(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    g: T.BufferGeometry = cube,
    ry = 0,
    rx = 0,
    rz = 0,
  ) {
    if (!batches.has(m)) batches.set(m, new Map());
    const entries = batches.get(m)!;
    if (!entries.has(g)) entries.set(g, []);
    entries
      .get(g)!
      .push(
        new T.Matrix4().compose(
          new T.Vector3(x, y, z),
          new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)),
          new T.Vector3(w, h, d),
        ),
      );
  }
  const blob = new T.MeshBasicMaterial({
    map: art.shade,
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
  });
  const shadow = (x: number, y: number, z: number, w: number, d: number) =>
    add(blob, x, y, z, w, 1, d, new T.PlaneGeometry(), 0, -Math.PI / 2);
  // Classroom shell, window bays, transoms, and plaster piers
  add(
    mat(old ? "#c5ad95" : "#d5d7cf", 0.62, 0, { map: art.tile }),
    0,
    -7.68,
    -4,
    80,
    0.36,
    90,
  );
  add(wall, 0, 10, -34, 74, 36, 0.7);
  add(wall, 34, 10, -4, 0.4, 36, 60);
  add(wall, 0, 27, -3, 70, 0.5, 70);
  add(
    mat(old ? "#8a7160" : lab ? "#397677" : "#40677a"),
    0,
    -4.1,
    -33.56,
    70,
    6.8,
    0.3,
  );
  add(trim, 0, -0.67, -33.3, 70, 0.18, 0.3);
  const view = new T.MeshBasicMaterial({
    map: art.garden,
    color: ["#fff7e2", "#fffde3", "#a6bfd0", "#e7a795"][time],
  });
  add(view, -27, 5, 0, 0.2, 48, 86);
  add(view, -15, 7, -32.94, 17, 14, 0.08);
  for (let x = -23; x <= -7; x += 4) add(trim, x, 7, -32.74, 0.26, 14, 0.35);
  for (let y = 0; y <= 14; y += 3.5) add(trim, -15, y, -32.73, 17, 0.16, 0.34);
  add(trim, -15, 0, -32.45, 17, 0.37, 1.16);
  add(wall, -22, -3.95, -1, 0.6, 7.1, 68);
  add(wall, -22, 22, -1, 0.6, 10, 68);
  for (let z = -33; z < 30; z += 13) {
    add(wall, -22, 8, z, 1.4, 19, 1.6);
    add(trim, -21.85, 0, z + 6.5, 1.7, 0.38, 13);
    for (let j = 0; j < 4; j++)
      add(trim, -21.87, 8.5, z + 3.25 * j, 0.38, 17, 0.24);
    for (let j = 0; j < 4; j++)
      add(trim, -21.8, 1 + 4 * j, z + 6.5, 0.32, 0.13, 13);
  }
  add(trim, 10, 6.2, -33, 22, 10.5, 0.65, round);
  add(
    mat("#ffffff", 0.95, 0, { map: art.board }),
    10,
    6.2,
    -32.6,
    21.6,
    9.95,
    0.18,
  );
  add(trim, 10, 1.04, -32.35, 22, 0.23, 1.23);
  add(ivory, 3, 1.25, -32, 0.84, 0.16, 0.16);
  add(timber, -3.8, 5.1, -33, 6, 8, 0.65);
  add(mat("#815032"), -3.8, 5.1, -32.6, 5.6, 7.55, 0.18);
  const covers = ["#bf4426", "#0f7582", "#eda62d", "#253553", "#9b5847"].map(
    (c) => mat(c),
  );
  for (let i = 0; i < 7; i++)
    add(
      i % 3 === 0 ? covers[2] : ivory,
      -5.8 + (i % 4) * 1.24,
      6.7 - Math.floor(i / 4) * 3,
      -32.42 + i * 0.04,
      1.6,
      2.4,
      0.045,
      cube,
      0,
      0,
      rng() * 0.33 - 0.15,
    );
  add(timber, 25, 3, -33, 9, 21, 0.65);
  add(metal, 25, 7, -32.5, 6.5, 6, 0.25);
  add(ivory, 21.8, 2, -32, 0.4, 0.5, 0.5);
  add(metal, 5.5, 14, -33, 3.5, 0.55, 3.5, rod, 0, 1.57);
  add(ivory, 5.5, 14, -32.6, 3.1, 0.12, 3.1, rod, 0, 1.57);
  for (let a of [0.3, 2.4])
    add(
      leg,
      5.5 + 0.56 * Math.sin(a),
      14 + 0.56 * Math.cos(a),
      -32.45,
      0.09,
      1.2,
      0.08,
      cube,
      0,
      0,
      -a,
    );
  for (let x of [-8, 10])
    for (let z of [-13, 8]) {
      add(metal, x, 24, z, 0.2, 6, 0.2, rod);
      add(ivory, x, 21, z, 1.6, 0.86, 1.6, rod);
      for (let a = 0; a < 6; a += (Math.PI * 2) / 3)
        add(
          ivory,
          x + 3 * Math.sin(a),
          21,
          z + 3 * Math.cos(a),
          1.1,
          0.12,
          5.4,
          round,
          a,
          0.1,
        );
    }
  const top = new RoundedBoxGeometry(6.4, 0.32, 4.2, 3, 0.087);
  const ink = mat("#113749"),
    glass = mat("#98d4e4", 0.23, 0.15),
    leaf = mat("#53763a");
  for (let x of [-16, -8, 0, 8, 16, 24])
    for (let z of [-24, -14, 0, 12]) {
      const hero = x === 0 && z === 0;
      if (
        (z === -14 && x === 0) ||
        (z === 0 && Math.abs(x) === 8) ||
        (z === 12 && Math.abs(x) < 16)
      )
        continue;
      const far = Math.hypot(x, z) > 19;
      if (hero) add(desk, 0, -0.16, 0, 1, 1, 1, top);
      else add(lab ? leg : timber, x, -0.16, z, 6.4, 0.32, 4.2, round);
      for (let s of [-1, 1]) {
        add(leg, x + s * 2.75, -0.61, z, 0.25, 0.58, 3.8, round);
        add(leg, x, -0.56, z + s * 1.73, 5.7, 0.46, 0.24, round);
        for (let u of [-1, 1]) {
          add(
            leg,
            x + s * 2.74,
            -3.85,
            z + u * 1.64,
            0.26,
            7.3,
            0.26,
            round,
            0,
            u * -0.042,
          );
          add(metal, x + s * 2.74, -7.22, z + u * 1.78, 0.34, 0.5, 0.34);
        }
        add(leg, x + s * 2.74, -5.55, z, 0.19, 0.26, 3.8);
      }
      add(old ? timber : leg, x, -1.45, z - 1.55, 5.3, 1.35, 0.16, round);
      shadow(x, -7.48, z, 10, 7);
      if (hero) continue;
      const cx = x + rng() - 0.5,
        cz = z + 3.4 + rng() * 1.4;
      add(chair, cx, -2.85, cz, 4, 0.39, 3.6, round);
      for (let s of [-1, 1]) {
        add(
          metal,
          cx + s * 1.56,
          -3.3,
          cz + 1.44,
          0.18,
          8.4,
          0.19,
          rod,
          0,
          0.09,
        );
        add(
          metal,
          cx + s * 1.56,
          -5.2,
          cz - 1.36,
          0.18,
          4.55,
          0.19,
          rod,
          0,
          0.04,
        );
      }
      if (!lab)
        add(chair, cx, 0.18, cz + 1.86, 4.12, 1.96, 0.29, round, 0, 0.09);
      if (quality === 0 && far) continue;
      if (lab) {
        for (let k = 0; k < 3; k++) {
          add(glass, x + k * 0.77, 0.67, z, 0.5, 1.34, 0.5, rod);
          add(ink, x + k * 0.77, 1.4, z, 0.56, 0.14, 0.56, rod);
        }
        add(metal, x - 1.7, 1.53, z - 0.8, 0.15, 3.1, 0.15, rod);
        add(metal, x - 1.2, 3, z - 0.8, 1.13, 0.15, 0.15);
      } else if (rng() < 0.85) {
        let bx = x + rng() * 2 - 1,
          bz = z + rng() * 1.3 - 0.6;
        for (let k = 0; k < 1 + rng() * 2; k++) {
          const a = rng() * 0.65 - 0.325,
            y = k * 0.25;
          add(
            covers[(k + Math.floor(Math.abs(x + z) / 4)) % 5],
            bx,
            y + 0.12,
            bz,
            1.69,
            0.24,
            2.31,
            round,
            a,
          );
          add(
            ivory,
            bx + 0.04,
            y + 0.12,
            bz + 0.04,
            1.65,
            0.165,
            2.27,
            cube,
            a,
          );
        }
        add(covers[2], bx + 1.46, 0.05, z, 0.09, 0.1, 1.72, round, 0.23);
        if (rng() > 0.54)
          add(ink, bx - 1.4, 0.24, z, 0.64, 0.47, 1.92, round, -0.3);
      }
    }
  for (let z of [-24, -13, -1]) {
    add(covers[4], -21, 1, z, 1.7, 1.96, 1.7, rod);
    for (let k = 0; k < 14; k++)
      add(
        leaf,
        -21 + rng() - 0.5,
        2.59 + rng(),
        z + rng() - 0.5,
        0.35,
        2.8,
        0.68,
        round,
        rng(),
        rng() * 2 - 1,
        rng() * 2 - 1,
      );
  }
  for (let [m, geos] of batches)
    for (let [g, list] of geos) {
      const mesh = new T.InstancedMesh(g, m, list.length);
      list.forEach((mx, i) => mesh.setMatrixAt(i, mx));
      mesh.receiveShadow = true;
      mesh.castShadow = m !== view && m !== blob && m !== wall;
      scene.add(mesh);
    }
  scene.background = new T.Color("#f4ead4");
  scene.fog = new T.FogExp2(wet ? "#abc3da" : "#ffe6bb", 0.007);
  scene.environment = art.env;
  scene.environmentIntensity = 0.31;
  scene.add(
    new T.HemisphereLight(
      ["#fffaf1", "#fff6ea", "#d4e8ff", "#ffd9be"][time],
      "#957762",
      wet ? 1.38 : 1.05,
    ),
  );
  const sun = new T.DirectionalLight(
    ["#fff4da", "#ffdda9", "#c3ddff", "#ffab67"][time],
    [2.6, 2.65, 0.53, 1.8][time],
  );
  sun.position.set(-24, [22, 16, 19, 10][time], [-8, -14, 6, -12][time]);
  sun.castShadow = quality > 0;
  Object.assign(sun.shadow.camera, {
    left: -27,
    right: 27,
    bottom: -24,
    top: 24,
    near: 0.5,
    far: 76,
  });
  sun.shadow.mapSize.setScalar(quality > 1 ? 2048 : 1024);
  sun.shadow.normalBias = 0.038;
  sun.shadow.bias = -0.00025;
  sun.shadow.radius = 3;
  scene.add(sun);
  return { scene, sun };
}
