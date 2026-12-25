export const kits = ["Standard · 12 g", "Sprint · 10 g", "Titan · 15 g"];
export const arenas = ["Classroom", "Neon rink", "Felt club"];
export function readStars(raw: string | null) {
  let n = Number(raw);
  return Number.isSafeInteger(n) && n >= 0 ? n : 0;
}
export function loadStars() {
  try {
    return readStars(localStorage.getItem("pf.stars.v1"));
  } catch {
    return 0;
  }
}
