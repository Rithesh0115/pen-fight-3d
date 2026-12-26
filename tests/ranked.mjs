import { io } from "socket.io-client";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
const url = "http://127.0.0.1:4201";
const processHandle = spawn(
  process.execPath,
  ["--import", "tsx", "server/index.mjs"],
  {
    env: {
      ...process.env,
      RANK_DB: ":memory:",
      PORT: 4201,
      HOST: "127.0.0.1",
      ORIGIN: "",
    },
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
  assert.equal((await (await fetch(url + "/healthz")).json()).version, "5.0.0");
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
  const board = async () => await (await fetch(url + "/leaderboard")).json();
  const queue = async (c, key = "") => {
    const joined = Promise.all([wait(c, "profile"), wait(c, "seat")]);
    c.emit("seat", {
      ranked: true,
      key,
      kit: { model: 1, color: 0 },
      code: "",
    });
    return joined;
  };
  const a = client(),
    b = client(),
    intruder = client();
  const [profile, host] = await queue(a);
  assert.equal(profile.rating, 1000);
  await reject(intruder, "seat", {
    code: host.code,
    kit: { model: 1, color: 0 },
  });
  await reject(intruder, "seat", {
    code: "",
    ranked: true,
    key: profile.token,
    kit: { model: 1, color: 0 },
  });
  const first = wait(a, "sync");
  const [other, guest] = await queue(b);
  const initial = await first;
  assert.equal(host.code, guest.code);
  assert.equal(JSON.stringify(initial).includes(profile.token), false);
  await reject(a, "flick", {
    id: initial.id,
    serial: 0,
    shot: { power: 1, angle: 1, strike: 0, spin: 2 },
  });
  const paused = wait(a, "wait");
  b.disconnect();
  await paused;
  const d = client(),
    resume = wait(a, "sync");
  await seat(d, guest.code, guest.ticket);
  assert.deepEqual(await resume, initial);
  const result = wait(a, "rating"),
    end = wait(a, "ended");
  d.emit("leave");
  assert.equal((await result).rating, 1016);
  await end;
  const data = await board();
  assert.equal(data.leaders.length, 2);
  assert.equal(data.leaders[0].wins, 1);
  assert.equal(data.leaders[1].losses, 1);
  assert.equal(JSON.stringify(data).includes("token"), false);
  const x = client(),
    y = client();
  const [same] = await queue(x, profile.token);
  assert.equal(same.id, profile.id);
  const seated = wait(x, "sync");
  await queue(y, other.token);
  let state = await seated;
  for (let i = 0; i < 5; i++) {
    const done = finish(x),
      turn = state.state.turn;
    [x, y][turn].emit("flick", {
      id: state.id,
      serial: state.state.serial,
      shot: { power: 1, angle: turn ? -1.57 : 1.57, strike: 0, spin: 0 },
    });
    state = await done;
    if (state.state.phase === "finished") break;
    assert.equal(state.state.phase, "round");
    const next = wait(x, "sync");
    x.emit("again", state.id);
    y.emit("again", state.id);
    state = await next;
  }
  assert.equal(state.state.phase, "finished");
  const final = await board();
  assert.equal(
    final.leaders.reduce((n, p) => n + p.wins, 0),
    2,
  );
  const closed = wait(x, "ended");
  x.emit("again", state.id);
  y.emit("again", state.id);
  y.emit("leave");
  await closed;
  assert.deepEqual(await board(), final);
  console.log(
    "PASS · ranked queue, profile recovery, private isolation, forfeits, Elo, five rounds and no duplicate awards",
  );
} finally {
  clients.forEach((c) => c.disconnect());
  processHandle.kill();
}
