import { io } from "socket.io-client";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
const url = "http://127.0.0.1:4199";
const processHandle = spawn(
  process.execPath,
  ["--import", "tsx", "server/index.mjs"],
  {
    env: { ...process.env, PORT: 4199, HOST: "127.0.0.1", ORIGIN: "" },
    stdio: ["ignore", "pipe", "inherit"],
  },
);
const wait = (s, event) =>
  once(s, event, { signal: AbortSignal.timeout(8000) }).then((a) => a[0]);
const clients = [];
function client() {
  const c = io(url, { forceNew: true });
  clients.push(c);
  return c;
}
async function seat(c, code = "", ticket = "") {
  const result = wait(c, "seat");
  c.emit("seat", {
    code,
    ticket,
    name: "Student",
    kit: { model: 1, color: 0 },
  });
  return result;
}
async function reject(c, event, arg) {
  const result = wait(c, "problem");
  c.emit(event, arg);
  await result;
}
try {
  await wait(processHandle.stdout, "data");
  assert.equal((await (await fetch(url + "/healthz")).json()).version, "3.0.0");
  const a = client(),
    b = client(),
    c = client();
  const { code } = await seat(a);
  assert.match(code, /^[A-Z2-9]{6}$/);
  const sync = wait(a, "sync"),
    guest = await seat(b, code),
    initial = await sync;
  assert.equal(initial.state.turn, 0);
  assert.notEqual(initial.state.kits[0].color, initial.state.kits[1].color);
  await reject(c, "seat", { code, kit: { model: 1, color: 0 } });
  const shot = {
    id: initial.id,
    serial: 0,
    shot: { power: 0.35, strike: 0, angle: 0 },
  };
  await reject(b, "flick", shot);
  await reject(a, "flick", { ...shot, shot: { ...shot.shot, power: 2 } });
  const finish = (s) =>
    new Promise((ok, fail) => {
      const t = setTimeout(() => fail(Error("No settling snapshot")), 7000);
      const done = (data) => {
        if (data.state.phase !== "moving") {
          s.off("sync", done);
          clearTimeout(t);
          ok(data);
        }
      };
      s.on("sync", done);
    });
  const final = Promise.all([finish(a), finish(b)]);
  a.emit("flick", shot);
  await reject(a, "flick", shot);
  const [one, two] = await final;
  assert.deepEqual(one, two);
  assert.equal(one.state.turn, 1);
  const paused = wait(a, "wait");
  b.disconnect();
  await paused;
  const recover = wait(a, "sync");
  const d = client();
  await seat(d, code, guest.ticket);
  assert.deepEqual(await recover, one);
  let state = one;
  for (let i = 0; i < 6 && state.state.phase !== "round"; i++) {
    const done = finish(a);
    const t = state.state.turn;
    [a, d][t].emit("flick", {
      id: state.id,
      serial: state.state.serial,
      shot: { power: 1, angle: t ? -1.57 : 1.57, strike: 0 },
    });
    state = await done;
  }
  assert.equal(state.state.phase, "round");
  const again = wait(a, "sync");
  a.emit("again", state.id);
  d.emit("again", state.id);
  const next = await again;
  assert.equal(next.state.round, 2);
  assert.equal(next.state.phase, "aim");
  const ended = wait(a, "ended");
  d.emit("leave");
  await ended;
  console.log(
    "PASS · capacity, turn, power, duplicates, sync, reconnect, knockout, next-round votes, exit",
  );
} finally {
  clients.forEach((c) => c.disconnect());
  processHandle.kill();
}
