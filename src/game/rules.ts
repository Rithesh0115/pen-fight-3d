export function resolve(score: number[], turn: number, out: boolean[]) {
  let next = score.slice();
  if (!out.some(Boolean)) return { score: next, turn: 1 - turn, result: "" };
  if (out.every(Boolean)) return { score: next, turn, result: "Draw" };
  let winner = out[0] ? 1 : 0;
  next[winner]++;
  return {
    score: next,
    turn,
    result:
      ["Blue", "Red"][winner] +
      " wins the " +
      (next[winner] >= 3 ? "match" : "round"),
  };
}
