import * as T from "three";
import { Art, random } from "./surfaces";
type Place = (
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  g?: T.BufferGeometry,
  ry?: number,
  rx?: number,
  rz?: number,
) => void;
export function completeRoom(
  add: Place,
  art: Art,
  old: boolean,
  lab: boolean,
  wall: T.Material,
  timber: T.Material,
  metal: T.Material,
  ivory: T.Material,
  trim: T.Material,
  round: T.BufferGeometry,
  rod: T.BufferGeometry,
  covers: T.Material[],
) {
  const mat = (color: string) =>
    new T.MeshStandardMaterial({ color, roughness: 0.67 });
  const wainscot = mat(old ? "#84614b" : lab ? "#327372" : "#32657a");
  const lamp = new T.MeshBasicMaterial({ color: "#fffbea" });
  const shade = mat("#233637");
  const rng = random(80);
  // Rear wall, pilasters and lower protective trim.
  add(wall, 6, 10, 32, 57, 36, 0.7);
  add(wall, 34, 10, 29, 0.4, 36, 7);
  add(wall, 0, 10, 33, 70, 36, 0.3);
  add(wall, -22, 8, 31, 1.4, 19, 1.6);
  add(wainscot, 6, -4, 31.45, 56, 7, 0.35);
  add(wainscot, 33.65, -4, 0, 0.34, 7, 64);
  for (let y of [-7.14, -0.45, 25.8]) {
    add(trim, 6, y, 31.18, 56, 0.35, 0.37);
    add(trim, 33.4, y, 0, 0.41, 0.35, 65);
  }
  for (let z of [-30, -9, 12, 29]) add(wall, 33, 9.6, z, 1.7, 34, 1.4);
  for (let x of [-15, 1, 18, 28])
    for (let z of [-22, 1, 22]) {
      add(metal, x, 26.36, z, 1.36, 0.47, 8.4, round);
      for (let a of [-0.32, 0.32])
        add(lamp, x + a, 26.06, z, 0.21, 0.24, 7.9, round);
    }
  for (let z of [-25, -2, 19]) add(wall, 6, 26.14, z, 56, 1.28, 1.6);
  // Double-leaf storage, open bookshelves and a slatted waiting bench.
  for (let x of [-14, 17, 24]) {
    add(timber, x, -0.8, 29.3, 6.8, 13.4, 3.4, round);
    add(shade, x, -0.1, 27.57, 6.1, 11.3, 0.16);
    for (let k = 0; k < 4; k++) {
      const y = k * 2.88 - 5.6;
      add(timber, x, y, 27.15, 6.2, 0.17, 1.3);
      for (let i = 0; i < 11; i++) {
        const h = 1.58 + rng() * 0.91;
        add(
          covers[Math.floor(rng() * 5)],
          x - 2.65 + i * 0.5,
          y + 0.08 + h / 2,
          27,
          0.43,
          h,
          0.99,
          round,
        );
        if (i % 3 !== 0)
          add(ivory, x - 2.65 + i * 0.5, y + 0.51, 26.49, 0.34, 0.1, 0.03);
      }
    }
  }
  for (let z of [-20, 2, 22]) {
    for (let y of [-2.95, -2.6, -2.25, -1.9, -1.55])
      add(timber, 30 + y + 0.8, -2.93, z, 0.32, 0.34, 9, round);
    for (let y of [-1.5, -0.6, 0.3])
      add(timber, 29.5, y, z, 0.27, 0.75, 9, round);
    for (let a of [-3.6, 3.6]) {
      add(metal, 29.5, -3.48, z + a, 0.25, 8, 0.3);
      add(metal, 28, -5.23, z + a, 0.24, 4.54, 0.3);
      add(metal, 28.8, -3.2, z + a, 2.3, 0.23, 0.31);
    }
  }
  // Coloured wall charts in shallow frames.
  for (let j = 0; j < 3; j++) {
    const z = -21 + 21 * j;
    add(trim, 33.48, 7, z, 0.52, 9.5, 8.1);
    add(ivory, 33.16, 7, z, 0.16, 9, 7.6);
    add(covers[j], 33, 10.5, z, 0.22, 1.1, 7.2);
    for (let k = 0; k < 6; k++)
      add(
        covers[(k + j) % 5],
        32.9,
        4.6 + (k % 3) * 1.7,
        z + (k < 3 ? -1.82 : 1.82),
        0.15,
        1.36,
        3.15,
        round,
      );
  }
  add(trim, 2, 5.2, 30.92, 18, 9, 0.4);
  add(wainscot, 2, 5.2, 30.65, 17.5, 8.5, 0.2);
  for (let k = 0; k < 11; k++) {
    const x = 9 - (k % 6) * 2.76,
      y = k < 6 ? 6.7 : 3.5;
    add(
      k % 4 === 2 ? covers[2] : ivory,
      x,
      y,
      30.47,
      2.28,
      2.92,
      0.08,
      undefined,
      0,
      0,
      (rng() - 0.5) * 0.13,
    );
    add(covers[k % 5], x, y + 0.95, 30.39, 1.9, 0.46, 0.05);
    for (let l = 0; l < 4; l++)
      add(
        shade,
        x,
        y + 0.34 - l * 0.32,
        30.4,
        1.35 + rng() * 0.48,
        0.066,
        0.025,
      );
  }
  for (let a of [20.47, 29.52]) add(trim, a, 3, -32.59, 0.31, 21.2, 0.43);
  add(trim, 25, 13.63, -32.58, 9.34, 0.46, 0.46);
  add(ivory, 25, 7, -32.31, 0.15, 6, 0.34);
  add(metal, 21.9, 1.74, -32.14, 0.53, 1.54, 0.12);
  add(ivory, 22.41, 1.78, -31.91, 1.56, 0.2, 0.26, round);
  // A recessed exterior with separate trees, masonry and rails gives parallax.
  const distant = new T.MeshBasicMaterial({ map: art.garden });
  add(distant, -59, 6, -4, 0.2, 95, 194);
  add(distant, -10, 8, -68, 161, 93, 0.2);
  const greens = ["#dde995", "#9ebc91", "#ffebae"].map(
    (color) =>
      new T.MeshBasicMaterial({ color, map: art.foliage, alphaTest: 0.52 }),
  );
  const bark = mat("#67533a"),
    crown = new T.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 11; i++) {
    const x = i < 8 ? -34 - rng() * 10 : -5 - (i - 8) * 10,
      z = i < 8 ? -35 + i * 10 : -48;
    add(bark, x, -4, z, 1.1, 28, 1.1, rod);
    for (const side of [-1, 1])
      add(bark, x + side * 1.5, 8, z, 0.45, 8, 0.45, rod, 0, 0, -side * 0.45);
    for (let n = 0; n < 7; n++)
      add(
        greens[n % 3],
        x + rng() * 7 - 3.5,
        9 + rng() * 10,
        z + rng() * 7 - 3.5,
        3 + rng() * 3,
        4,
        5,
        crown,
        rng() * 4,
      );
  }
  for (let z = -32; z < 32; z += 8) add(ivory, -28, -1, z, 0.42, 8, 0.42);
  add(ivory, -28, 2.85, 0, 0.48, 0.48, 67);
  add(wall, -27, -5.1, 0, 10, 0.8, 67);
  add(mat("#6e8c48"), -14, -12, -14, 94, 0.4, 120);
  add(mat("#657b76"), -34, 0, 40, 42, 24, 1);
}
