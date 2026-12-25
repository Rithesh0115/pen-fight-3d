import * as T from "three";
import { useMemo, useEffect } from "react";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function buildRoom() {
  const parts: T.BufferGeometry[] = [];
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    rotation = 0,
  ) {
    const geo = new T.BoxGeometry(w, h, d).rotateY(rotation).translate(x, y, z);
    const attr = geo.attributes.position,
      colors = [],
      c = new T.Color(color);
    for (let i = 0; i < attr.count; i++) {
      let shade = attr.getY(i) < y ? 0.78 : 1;
      colors.push(c.r * shade, c.g * shade, c.b * shade);
    }
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    parts.push(geo);
  }
  const iron = "#264352",
    wood = "#c78143",
    cream = "#ffebbf";
  box(0, -0.78, 0, 10, 0.04, 10, "#c2aca0");
  for (let i = -7; i <= 7; i++) {
    box(i * 0.6, -0.759, 0, 0.005, 0.002, 10, "#998e83");
    box(0, -0.759, i * 0.6, 10, 0.002, 0.005, "#998e83");
  }
  for (let i of [-1, 1]) {
    box(i * 3.3, 0.55, 0, 0.1, 3, 10, cream);
    box(i * 3.23, -0.32, 0, 0.05, 1, 10, "#448d88");
    for (let j = -3; j <= 3; j++) {
      box(i * 3.19, 0.88, j * 1.24, 0.03, 1.45, 1.15, "#b9ecff");
      for (let k of [0, 0.72, -0.72])
        box(i * 3.15, 0.88 + k, j * 1.24, 0.06, 0.04, 1.21, "#fff4db");
      box(i * 3.145, 0.88, j * 1.24, 0.055, 1.45, 0.04, cream);
      box(i * 3.1, 0.15, j * 1.24, 0.16, 0.065, 1.22, wood);
    }
  }
  box(0, 0.6, -3.5, 7, 3, 0.1, cream);
  box(0, -0.38, -3.42, 7, 1, 0.1, "#448d88");
  box(0, 0.63, -3.34, 3.65, 1.26, 0.09, wood);
  box(0, 0.02, -3.25, 3.7, 0.06, 0.18, "#804522");
  for (let j of [-1, 1]) {
    box(j * 2.42, 0.65, -3.35, 0.7, 0.93, 0.04, "#a06839");
    for (let i = 0; i < 6; i++)
      box(
        j * 2.42 + ((i % 2) - 0.5) * 0.31,
        0.95 - Math.floor(i / 2) * 0.3,
        -3.32,
        0.23,
        0.245,
        0.025,
        ["#ffbd30", "#ffefbf", "#7ccee1"][i % 3],
      );
  }
  for (let x of [-2, -1, 0, 1, 2])
    for (let z of [-2.55, -1.7, -0.85, 0, 0.85, 1.7, 2.55]) {
      const primary = x === 0 && z === 0;
      if (!primary) {
        box(x, -0.022, z, 0.7, 0.044, 0.5, wood);
        box(x, 0, z, 0.7, 0.01, 0.5, "#e6ac62");
        const book = ["#158589", "#ee6441", "#3c5aa4", "#f7af24"][
          Math.abs(x * 7 + Math.round(z * 10)) % 4
        ];
        box(x + 0.12, 0.016, z, 0.16, 0.02, 0.21, "#fff8df", 0.21);
        box(x + 0.12, 0.029, z, 0.166, 0.006, 0.214, book, 0.21);
        box(x + 0.12, 0.033, z - 0.04, 0.09, 0.001, 0.042, "#fff4cb", 0.21);
        box(x - 0.14, 0.01, z, 0.012, 0.01, 0.17, "#ffc131", -0.42);
      }
      box(x, -0.105, z, 0.63, 0.13, 0.42, "#92542e");
      box(x, -0.17, z, 0.65, 0.022, 0.45, iron);
      for (const a of [-1, 1]) {
        for (const b of [-1, 1])
          box(x + a * 0.296, -0.39, z + b * 0.19, 0.032, 0.73, 0.032, iron);
        box(x + a * 0.296, -0.63, z, 0.025, 0.025, 0.39, iron);
      }
      box(x, -0.754, z, 0.75, 0.004, 0.55, "#998678");
      if (primary) continue;
      box(x, -0.326, z + 0.37, 0.39, 0.037, 0.34, "#b96b32");
      for (const a of [-1, 1]) {
        box(x + a * 0.17, -0.34, z + 0.51, 0.022, 0.83, 0.022, iron);
        box(x + a * 0.17, -0.545, z + 0.235, 0.022, 0.42, 0.022, iron);
      }
      box(x, 0.005, z + 0.515, 0.4, 0.148, 0.032, "#ce8142");
    }
  const merged = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return merged;
}
function chalk() {
  const c = document.createElement("canvas");
  c.width = 1280;
  c.height = 420;
  const g = c.getContext("2d")!;
  g.fillStyle = "#144942";
  g.fillRect(0, 0, 1280, 420);
  g.fillStyle = "#fff5d6";
  g.font = "italic bold 110px serif";
  g.textAlign = "center";
  g.fillText("Physics Club", 640, 200);
  g.font = "40px monospace";
  g.fillStyle = "#ffda7d";
  g.fillText("F = ma       •       p = mv", 640, 305);
  g.strokeStyle = "#f9eeca";
  g.lineWidth = 5;
  for (let j of [150, 1130])
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.ellipse(j, 205, 115, 44, (i * Math.PI) / 3, 0, 7);
      g.stroke();
    }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
export function Classroom({ gold }: { gold: boolean }) {
  const geometry = useMemo(buildRoom, []),
    map = useMemo(chalk, []);
  useEffect(
    () => () => {
      map.dispose();
      geometry.dispose();
    },
    [map, geometry],
  );
  return (
    <>
      <color attach="background" args={[gold ? "#ffc87d" : "#bde4ef"]} />
      <fog attach="fog" args={[gold ? "#ffbc72" : "#ffeac9", 1.45, 8]} />
      <mesh geometry={geometry}>
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh position={[0, 0.63, -3.285]}>
        <planeGeometry args={[3.54, 1.15]} />
        <meshBasicMaterial map={map} />
      </mesh>
    </>
  );
}
export const styles = ["Ballpoint", "Gel", "Fountain", "Pencil"];
export const inks = [
  "#135aff",
  "#fb402a",
  "#05886e",
  "#8e36dc",
  "#fa9d0c",
  "#202632",
];
export function Instrument({
  style,
  ink,
  kit,
}: {
  style: number;
  ink: number;
  kit: number;
}) {
  const color = inks[ink],
    chrome = "#d5e0e6",
    dark = "#192337";
  function barrel(
    y: number,
    h: number,
    r: number,
    c: string,
    end = r,
    metal = false,
  ) {
    return (
      <mesh position-y={y} castShadow>
        <cylinderGeometry args={[end, r, h, 20]} />
        <meshStandardMaterial
          color={c}
          metalness={metal ? 0.52 : 0.1}
          roughness={metal ? 0.24 : 0.34}
        />
      </mesh>
    );
  }
  return (
    <group rotation-z={-Math.PI / 2}>
      {barrel(-0.01, 0.107, 0.0059, color)}
      {barrel(-0.065, 0.004, 0.006, chrome, 0.006, true)}
      {barrel(-0.0695, 0.005, 0.004, style === 3 ? "#ff9b98" : dark)}
      {barrel(-0.051, 0.003, 0.0061, ["#fff", "#9fff61", "#ffcf52"][kit])}
      {barrel(0.035, 0.029, 0.006, style === 2 ? color : dark)}
      {barrel(0.052, 0.005, 0.006, chrome, 0.005, true)}
      {style === 2 ? (
        <group scale={[1, 1, 0.28]}>
          {barrel(0.063, 0.018, 0.005, "#ffbd43", 0.0004, true)}
          <mesh position={[0, 0.064, 0.004]}>
            <boxGeometry args={[0.0005, 0.012, 0.001]} />
            <meshBasicMaterial color={dark} />
          </mesh>
        </group>
      ) : (
        <>
          {barrel(
            0.061,
            0.013,
            0.005,
            style === 3 ? chrome : color,
            0.0016,
            true,
          )}
          {barrel(
            0.07,
            0.005,
            0.0015,
            style === 3 ? dark : chrome,
            0.00055,
            true,
          )}
        </>
      )}
      {style === 1 && barrel(-0.033, 0.025, 0.006, "#83cddb")}
      {style === 2 && barrel(-0.047, 0.035, 0.0063, dark)}
      {style === 3 && barrel(0.006, 0.031, 0.006, chrome, 0.006, true)}
      {Array.from({ length: 6 }, (_, i) => (
        <group key={i}>
          {barrel(
            0.026 + i * 0.004,
            0.001,
            0.00615,
            style === 2 ? "#ffbf55" : "#526478",
          )}
        </group>
      ))}
      <mesh position={[-0.003, -0.044, 0.0055]} rotation-y={-0.4} castShadow>
        <boxGeometry args={[0.003, 0.035, 0.0014]} />
        <meshStandardMaterial color={chrome} metalness={0.5} />
      </mesh>
    </group>
  );
}
