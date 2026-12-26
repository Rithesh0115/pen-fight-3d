export const pens = [
  { name: "Ballpoint", g: 11, r: 0.056, length: 1.42, mu: 0.26, bias: 0.02 },
  { name: "Gel", g: 12, r: 0.061, length: 1.5, mu: 0.28, bias: -0.03 },
  { name: "Fountain", g: 15, r: 0.067, length: 1.47, mu: 0.25, bias: 0.045 },
  {
    name: "Mechanical pencil",
    g: 10,
    r: 0.052,
    length: 1.52,
    mu: 0.29,
    bias: 0.06,
  },
  { name: "Marker", g: 16, r: 0.081, length: 1.39, mu: 0.31, bias: -0.05 },
  { name: "Rollerball", g: 14, r: 0.063, length: 1.46, mu: 0.26, bias: 0.015 },
];
export const colors = [
  "#145ee5",
  "#b92232",
  "#0b8274",
  "#663ac6",
  "#da7416",
  "#252a39",
  "#d93998",
  "#0dacc9",
];
export type Kit = { model: number; color: number };
export const defaults: Kit[] = [
  { model: 1, color: 0 },
  { model: 5, color: 1 },
];
