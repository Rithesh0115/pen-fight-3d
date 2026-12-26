import * as T from "three";

export function drawing(
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d", { willReadFrequently: true })!);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
export function random(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export const rooms = ["Teak Hall", "College Studio", "Science Lab"];
export const lights = ["Morning", "Afternoon", "Rainy day", "Evening"];
export async function loadArt() {
  const load = new T.TextureLoader();
  const [wood, garden] = await Promise.all(
    ["teak", "campus"].map((id) => load.loadAsync("/" + id + ".webp")),
  );
  for (let t of [wood, garden]) {
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
  }
  const rng = random(756);
  const normal = drawing(768, 432, (c) => {
    c.drawImage(wood.image, 0, 0, 768, 432);
    const a = c.getImageData(0, 0, 768, 432),
      raw = a.data.slice();
    for (let i = 0; i < raw.length; i += 4) {
      a.data[i] = 128 + (raw[i] - raw[i + 4]) * 0.57;
      a.data[i + 1] = 128 + (raw[i + 3072] - raw[i]) * 0.57;
      a.data[i + 2] = 254;
    }
    c.putImageData(a, 0, 0);
  });
  normal.colorSpace = T.NoColorSpace;
  const rough = drawing(768, 432, (c) => {
    c.drawImage(wood.image, 0, 0, 768, 432);
    c.fillStyle = "#9996";
    c.fillRect(0, 0, 768, 432);
  });
  rough.colorSpace = T.NoColorSpace;
  const plaster = drawing(512, 512, (c) => {
    c.fillStyle = "#eee9df";
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 17000; i++) {
      c.fillStyle = "rgba(65,55,40," + rng() * 0.12 + ")";
      c.fillRect(rng() * 512, rng() * 512, 2, 2);
    }
  });
  plaster.wrapS = plaster.wrapT = T.RepeatWrapping;
  plaster.repeat.set(6, 3);
  const tile = drawing(256, 256, (c) => {
    c.drawImage(plaster.image, 0, 0, 256, 256);
    c.strokeStyle = "#90877a";
    c.lineWidth = 3;
    c.strokeRect(0, 0, 256, 256);
  });
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.repeat.set(16, 18);
  const board = drawing(1536, 560, (c) => {
    c.fillStyle = "#163430";
    c.fillRect(0, 0, 1536, 560);
    for (let i = 0; i < 800; i++) {
      c.fillStyle = "#e7fffb03";
      c.beginPath();
      c.ellipse(rng() * 1536, rng() * 560, rng() * 170, 7, rng() - 0.5, 0, 7);
      c.fill();
    }
    c.strokeStyle = c.fillStyle = "#e7f4deba";
    c.lineWidth = 4;
    c.font = "italic 53px cursive";
    c.fillText("Impulse   &   momentum", 72, 102);
    c.fillText("J = ∫ F dt  =  Δp", 118, 235);
    c.fillText("p = mv", 190, 365);
    c.fillText("θ", 1030, 408);
    c.fillText("F", 1220, 145);
    c.beginPath();
    c.moveTo(74, 125);
    c.lineTo(625, 119);
    c.moveTo(820, 438);
    c.lineTo(1372, 438);
    c.moveTo(877, 437);
    c.lineTo(1210, 151);
    c.lineTo(1196, 196);
    c.moveTo(1210, 151);
    c.lineTo(1168, 158);
    c.moveTo(998, 437);
    c.arc(877, 437, 121, 0, -0.7, true);
    c.stroke();
    for (let i = 0; i < 12000; i++) {
      c.fillStyle = "#13343077";
      c.fillRect(rng() * 1536, rng() * 560, 2, 3);
    }
  });
  const shade = drawing(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#231307f0");
    g.addColorStop(0.55, "#2114069a");
    g.addColorStop(1, "#23130700");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const env = drawing(512, 256, (c) => {
    c.fillStyle = "#5d5145";
    c.fillRect(0, 0, 512, 256);
    c.fillStyle = "#b0b6c0";
    c.fillRect(0, 0, 512, 100);
    for (let x = 0; x < 512; x += 94) {
      c.fillStyle = "#fbfaff";
      c.fillRect(x, 26, 76, 98);
      c.fillStyle = "#272938";
      c.fillRect(x + 12, 0, 5, 148);
      c.fillRect(x, 69, 90, 5);
    }
    c.fillStyle = "#21252d";
    c.fillRect(0, 155, 512, 36);
    c.fillStyle = "#dcb491";
    c.fillRect(0, 197, 512, 50);
  });
  env.mapping = T.EquirectangularReflectionMapping;
  const foliage = drawing(256, 256, (c) => {
    const seed = random(452);
    for (let i = 0; i < 115; i++) {
      const x = 256 * seed(),
        y = 256 * seed(),
        l = 22 + Math.floor(seed() * 28);
      for (let j = 0; j < 44; j++) {
        c.fillStyle =
          "hsl(" + (75 + seed() * 30) + " 42% " + (l + seed() * 16) + "%)";
        c.beginPath();
        c.ellipse(
          x + seed() * 32 - 16,
          y + seed() * 36 - 18,
          2 + seed() * 4,
          2.6,
          seed() * Math.PI,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
    }
  });
  foliage.wrapS = foliage.wrapT = T.RepeatWrapping;
  foliage.repeat.set(4, 2);
  return {
    wood,
    garden,
    normal,
    rough,
    plaster,
    tile,
    board,
    shade,
    env,
    foliage,
  };
}
export type Art = Awaited<ReturnType<typeof loadArt>>;
export function disposeScene(group: T.Object3D) {
  group.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      for (const m of [o.material].flat()) m.dispose();
      if (o instanceof T.InstancedMesh) o.dispose();
    }
  });
  group.clear();
}
