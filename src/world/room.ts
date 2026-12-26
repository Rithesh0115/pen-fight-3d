import { completeRoom } from "./architecture";
import type { Seat } from "./movement";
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
    lab ? 0.35 : 0.69,
    0.02,
    {
      map: lab ? null : art.wood,
      roughnessMap: art.rough,
      normalMap: art.normal,
      normalScale: new T.Vector2(1.28, 1.28),
    },
  );
  // Daylight scattered by the trees beyond the high windows. Attenuate only
  // direct irradiance, so sky fill and metallic reflections remain visible.
  desk.onBeforeCompile = (shader) => {
    shader.uniforms.sunPatch = { value: wet ? 0 : time === 3 ? 0.62 : 0.84 };
    shader.uniforms.sunShift = { value: time * 0.34 };
    shader.vertexShader =
      "varying vec3 localPoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlocalPoint = position;",
      );
    shader.fragmentShader =
      "varying vec3 localPoint; uniform float sunPatch, sunShift;\n" +
      shader.fragmentShader.replace(
        "#include <lights_fragment_end>",
        `
      #include <lights_fragment_end>
      vec2 st = localPoint.xz;
      // Fine routing, a graduated scale and a worn outer rim on the timber.
      vec2 border=vec2(3.2,2.1)-abs(st);
      float edgeDist=min(border.x,border.y);
      float groove=1.-smoothstep(.004,.012,abs(edgeDist-.105));
      float ticks=1.-smoothstep(.003,.009,abs(fract(st.x*10.+.5)-.5)*.1);
      float tickLength=.046+.065*step(.47,abs(fract(st.x*2.)-.5));
      float graduations=step(st.y,0.)*step(abs(st.x),3.)*ticks*step(.105,border.y)*step(border.y,.105+tickLength);
      reflectedLight.directDiffuse *= (1.-.52*max(groove,graduations))*(1.+.38*(1.-smoothstep(.0,.085,edgeDist)));
      float line=st.y-.52*st.x+sunShift;
      float bar=1.-smoothstep(.07,.22,abs(line-2.1));
      float edge=smoothstep(-2.4,-1.4,line)*(1.-smoothstep(2.95,3.45,line));
      float leaves=.35*sin(st.x*17.+sin(st.y*7.))+sin(st.y*8.+sin(st.x*11.))*.4+sin(line*19.)*.2;
      float beam=edge*(1.-.82*bar)*smoothstep(-.8,.4,leaves+.33+st.x*.27+1.1);
      reflectedLight.directDiffuse *= mix(1.,.28+1.6*beam,sunPatch);
      reflectedLight.directSpecular *= mix(1.,.25+1.2*beam,sunPatch);
    `,
      );
  };
  const leg = mat("#232a2d", 0.5, 0.61),
    chair = old ? timber : mat(lab ? "#4c8c85" : "#175c79");
  const solids: T.Box3[] = [],
    seats: Seat[] = [];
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
    if (m !== blob && x >= -22 && z >= -34) {
      if (!g.boundingBox) g.computeBoundingBox();
      const box = g.boundingBox!.clone().applyMatrix4(entries.get(g)!.at(-1)!);
      if (box.max.y > -7.45) solids.push(box);
    }
  }
  const blob = new T.MeshBasicMaterial({
    map: art.shade,
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
  });
  const shadowGeo = new T.PlaneGeometry();
  const shadow = (x: number, y: number, z: number, w: number, d: number) =>
    add(blob, x, y, z, w, d, 1, shadowGeo, 0, -Math.PI / 2);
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
  add(wall, 14, 10, -34, 42, 36, 0.7);
  add(wall, -15, 21, -34, 17, 14, 0.7);
  add(wall, -15, -4, -34, 17, 8, 0.7);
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
  const cloth = mat("#192433"),
    zip = mat("#47515b"),
    rivet = mat("#96897b", 0.28, 0.76);
  const ink = mat("#113749"),
    glass = mat("#98d4e4", 0.23, 0.15),
    leaf = mat("#53763a");
  // Flush brass fasteners and recessed slots at the four desk corners.
  const brass = mat("#c8a274", 0.29, 0.78);
  for (const x of [-2.96, 2.96])
    for (const z of [-1.86, 1.86]) {
      add(brass, x, -0.007, z, 0.089, 0.018, 0.089, rod);
      add(leg, x, 0.002, z, 0.057, 0.003, 0.008, cube, x * z);
    }
  // Ribbed fabric bunched at the sides of the classroom windows.
  const fabric = mat(old ? "#376863" : lab ? "#577189" : "#bd6943", 0.94);
  for (let bay = 0; bay < 5; bay++) {
    const z = -33 + bay * 13;
    add(brass, -20.55, 16.65, z + 6.5, 0.12, 13, 0.12, rod, 0, Math.PI / 2);
    for (const side of [-1, 1])
      for (let j = 0; j < 5; j++) {
        const dz = z + 6.5 + side * (5.94 - j * 0.335);
        add(
          fabric,
          -20.69 + 0.12 * (j % 2),
          8.69,
          dz,
          0.29,
          15.59 + Math.sin(j) * 0.14,
          0.51,
          quality === 0 ? cube : round,
          side * 0.35,
        );
        add(brass, -20.65, 16.58, dz, 0.21, 0.39, 0.105, rod);
      }
  }
  for (let x of [-16, -5.5, 0, 5.5, 16, 24])
    for (let z of [-25, -12.5, 0, 13]) {
      const hero = x === 0 && z === 0;
      if (!hero && (x === 0 || (z >= 0 && Math.abs(x) < 10))) continue;
      seats.push({ x, z, hero });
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
      const cx = hero ? x : x + rng() - 0.5,
        cz = hero ? 4.15 : z + 4.08 + rng() * 0.58;
      shadow(cx, -7.47, cz, 6, 5.5);
      add(chair, cx, -2.85, cz, 4, 0.39, 3.6, round);
      for (let s of [-1, 1]) {
        add(
          metal,
          cx + s * 1.56,
          hero ? -3.62 : -3.3,
          cz + 1.44,
          0.18,
          hero ? 7.72 : 8.4,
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
      add(
        chair,
        cx,
        hero ? -0.42 : 0.18,
        cz + 1.86,
        4.12,
        hero ? 1.52 : lab ? 1.2 : 1.96,
        0.29,
        round,
        0,
        0.09,
      );
      if (!lab) {
        for (const side of [-1, 1])
          add(
            rivet,
            cx + side * 1.56,
            hero ? -0.38 : 0.22,
            cz + 2.018,
            0.105,
            0.05,
            0.105,
            rod,
            0,
            Math.PI / 2,
          );
        if ((x === -16 && z === 0) || (x === 16 && z === -25)) {
          add(
            cloth,
            cx - 0.6,
            -0.67,
            cz + 2.66,
            2.52,
            3.7,
            1.55,
            round,
            0,
            0.09,
          );
          add(zip, cx - 0.6, -1.44, cz + 3.33, 2.18, 1.51, 0.45, round);
          add(cloth, cx - 0.6, -1.6, cz + 3.53, 2.19, 1.26, 0.22, round);
          for (const a of [-1, 1])
            add(
              cloth,
              cx - 0.6 + a * 0.69,
              1.07,
              cz + 1.97,
              0.26,
              0.18,
              1.04,
              round,
            );
          add(covers[4], cx - 0.6, 0.27, cz + 3.46, 0.49, 0.33, 0.07, round);
        }
      }
      if (hero || (quality === 0 && far)) continue;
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
        shadow(bx, 0.013, bz, 3.2, 3.2);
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
  completeRoom(
    add,
    art,
    old,
    lab,
    wall,
    timber,
    metal,
    ivory,
    trim,
    round,
    rod,
    covers,
  );
  for (let [m, geos] of batches)
    for (let [g, list] of geos) {
      // Partition large batches so the frustum can discard whole rows.
      const groups = new Map<number, T.Matrix4[]>();
      for (const matrix of list) {
        const cell =
          list.length < 48 ? 0 : Math.floor((matrix.elements[14] + 32) / 21);
        if (!groups.has(cell)) groups.set(cell, []);
        groups.get(cell)!.push(matrix);
      }
      for (const list of groups.values()) {
        const mesh = new T.InstancedMesh(g, m, list.length);
        list.forEach((mx, i) => mesh.setMatrixAt(i, mx));
        mesh.receiveShadow = true;
        mesh.castShadow = !(m instanceof T.MeshBasicMaterial) && m !== wall;
        mesh.computeBoundingSphere();
        if (g === round && list.length >= 8) {
          const lod = new T.LOD();
          const low = new T.InstancedMesh(cube, m, list.length);
          low.instanceMatrix = mesh.instanceMatrix;
          low.castShadow = mesh.castShadow;
          low.receiveShadow = true;
          lod.position.copy(mesh.boundingSphere!.center);
          low.position.copy(lod.position).negate();
          mesh.position.copy(low.position);
          lod.addLevel(mesh, 0);
          lod.addLevel(low, mesh.boundingSphere!.radius + 16, 0.1);
          scene.add(lod);
        } else scene.add(mesh);
      }
    }
  scene.background = new T.Color("#f4ead4");
  scene.fog = new T.FogExp2(wet ? "#abc3da" : "#ffe6bb", 0.005);
  scene.environment = art.env;
  scene.environmentIntensity = wet ? 0.47 : 0.36;
  scene.add(
    new T.HemisphereLight(
      ["#fffaf1", "#fff6ea", "#d4e8ff", "#ffd9be"][time],
      "#957762",
      wet ? 1.45 : time === 3 ? 0.91 : 1.06,
    ),
  );
  const sun = new T.DirectionalLight(
    ["#fff4da", "#ffdda9", "#c3ddff", "#ffab67"][time],
    [3.1, 3.26, 0.64, 2.24][time],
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
  return { scene, sun, solids, seats };
}
