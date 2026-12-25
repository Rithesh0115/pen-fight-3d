import { io } from "socket.io-client";
import assert from "node:assert/strict";
const connect = () => {
  const c = io("http://127.0.0.1:" + (process.env.PORT || 4173), {
    forceNew: true,
  });
  c.on("state", (v) => (c.state = v));
  return c;
};
const cmd = (c, type, data = {}) =>
  c.timeout(3000).emitWithAck("command", { type, seq: c.state?.seq, ...data });
const a = connect(),
  b = connect(),
  c = connect();
const wait = async (fn) => {
  for (let i = 0; i < 300; i++) {
    if (fn()) return;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw Error("Timeout " + JSON.stringify(a.state));
};
try {
  const { code } = await cmd(a, "create");
  const red = await cmd(b, "join", { code });
  assert.equal(await cmd(c, "join", { code }), false);
  await wait(() => b.state?.phase === "Lobby");
  await cmd(a, "ready");
  await cmd(b, "ready");
  await wait(() => a.state.phase === "Ready");
  const shot = { a: Math.PI, p: 100, s: 0, seq: 0 };
  assert.equal(await cmd(b, "shot", shot), false);
  assert.equal(await cmd(a, "shot", { ...shot, p: 101 }), false);
  assert.equal(await cmd(a, "shot", shot), true);
  assert.equal(await cmd(a, "shot", shot), false);
  await wait(() => b.state.phase === "Result" && a.state.phase === "Result");
  assert.deepEqual(a.state, b.state);
  assert.deepEqual(a.state.score, [0, 1]);
  b.disconnect();
  await wait(() => a.state.phase === "Reconnecting");
  assert.equal(await cmd(c, "resume", { code, key: "invalid" }), false);
  assert.equal((await cmd(c, "resume", red)).i, 1);
  await wait(() => c.state?.phase === "Result");
  await cmd(a, "next");
  await cmd(c, "next");
  await wait(() => a.state.round === 2 && a.state.phase === "Ready");
  assert.equal(a.state.turn, 1);
  assert.equal(await cmd(c, "leave"), true);
  console.log("Room tests passed");
} finally {
  for (let x of [a, b, c]) x.disconnect();
}
