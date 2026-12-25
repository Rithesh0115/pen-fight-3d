import { gzipSync } from "node:zlib";
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { Server } from "socket.io";
import { create, R } from "../src/game/physics.ts";
import { resolve } from "../src/game/rules.ts";
await R.init();
const html = readFileSync("dist/index.html"),
  packed = gzipSync(html, { level: 6 }),
  rooms = new Map();
const http = createServer((req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (req.url === "/healthz") {
    res.end("ok");
    return;
  }
  if (req.url?.split("?")[0] !== "/") {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Vary", "Accept-Encoding");
  res.setHeader("Cache-Control", "no-cache");
  const gzip = (req.headers["accept-encoding"] || "")
    .split(",")
    .some((x) => x.trim() === "gzip");
  if (gzip) res.setHeader("Content-Encoding", "gzip");
  res.end(gzip ? packed : html);
});
const io = new Server(http, {
  maxHttpBufferSize: 4096,
  allowRequest: (req, done) => {
    let origin = req.headers.origin;
    done(
      null,
      !origin ||
        origin === (process.env.ORIGIN || "http://" + req.headers.host),
    );
  },
});
const token = () => randomBytes(24).toString("hex");
function publish(r) {
  const both = r.players.every(Boolean);
  const state = {
    code: r.code,
    seq: r.seq,
    turn: r.turn,
    score: r.score,
    round: r.round,
    result: r.result,
    phase: !both
      ? r.keys[1]
        ? "Reconnecting"
        : "Waiting for Red"
      : r.result
        ? "Result"
        : !r.ready.every(Boolean)
          ? "Lobby"
          : r.game.status(),
    ready: r.ready,
    impact: r.game.impact,
    poses: r.game.pens.map((b, i) => [
      b.translation(),
      b.rotation(),
      r.game.out[i],
    ]),
  };
  for (const s of r.players) s?.emit("state", state);
}
function remove(r) {
  rooms.delete(r.code);
  for (const s of r.players)
    if (s) {
      s.emit("closed");
      s.data.room = null;
    }
  r.game.world.free();
}
io.on("connection", (s) => {
  let count = 0,
    at = Date.now();
  s.on("command", (m, ack) => {
    if (Date.now() - at > 1000) {
      count = 0;
      at = Date.now();
    }
    if (++count > 20) return s.disconnect(true);
    const reply = (v) => {
      if (typeof ack === "function") ack(v);
    };
    if (!m || typeof m !== "object") return reply(false);
    let r = s.data.room,
      i = s.data.i;
    if (!r) {
      let code = m.code;
      if (m.type === "create" && rooms.size < 100) {
        do {
          code = randomBytes(4).toString("hex").toUpperCase();
        } while (rooms.has(code));
        r = {
          code,
          players: [null, null],
          keys: [token(), null],
          seq: 0,
          round: 1,
          score: [0, 0],
          turn: 0,
          result: "",
          ready: [false, false],
          game: create(),
          active: false,
          last: Date.now(),
        };
        rooms.set(code, r);
        i = 0;
      } else {
        r = rooms.get(code);
        if (!r) return reply(false);
        if (m.type === "resume" && typeof m.key === "string") {
          i = r.keys.indexOf(m.key);
          if (i < 0) return reply(false);
          const old = r.players[i];
          if (old) {
            old.data.room = null;
            old.disconnect(true);
          }
        } else if (m.type === "join" && !r.keys[1] && r.players[0]) {
          i = 1;
          r.keys[1] = token();
        } else return reply(false);
      }
      s.data.room = r;
      s.data.i = i;
      r.players[i] = s;
      r.last = Date.now();
      reply({ code, i, key: r.keys[i] });
      publish(r);
      return;
    }
    if (m.type === "leave") {
      remove(r);
      return reply(true);
    }
    if (!r.players.every(Boolean) || m.seq !== r.seq) return reply(false);
    if (m.type === "ready" && !r.ready[i] && !r.result) r.ready[i] = true;
    else if (
      m.type === "shot" &&
      r.ready.every(Boolean) &&
      !r.result &&
      !r.active &&
      r.turn === i &&
      Number.isFinite(m.a) &&
      Math.abs(m.a) <= Math.PI &&
      r.game.fire(i, m.a, m.p, m.s)
    ) {
      r.active = true;
      r.seq++;
    } else if (m.type === "next" && r.result && !r.ready[i]) {
      r.ready[i] = true;
      if (r.ready.every(Boolean)) {
        if (r.score.includes(3)) {
          r.round = 1;
          r.score = [0, 0];
        } else if (r.result !== "Retry") r.round++;
        r.game.world.free();
        r.game = create();
        r.turn = (r.round - 1) % 2;
        r.result = "";
        r.seq++;
      }
    } else return reply(false);
    r.last = Date.now();
    reply(true);
    publish(r);
  });
  s.on("disconnect", () => {
    const r = s.data.room;
    if (r) {
      r.players[s.data.i] = null;
      r.last = Date.now();
      publish(r);
    }
  });
});
setInterval(() => {
  for (const r of rooms.values()) {
    if (Date.now() - r.last > (r.players.every(Boolean) ? 900000 : 120000)) {
      remove(r);
      continue;
    }
    if (
      !r.players.every(Boolean) ||
      !r.ready.every(Boolean) ||
      r.result ||
      r.game.status() !== "Moving"
    )
      continue;
    r.game.advance(1 / 30);
    if (r.active && r.game.status() !== "Moving") {
      r.active = false;
      if (r.game.status() === "Reset required") r.result = "Retry";
      else Object.assign(r, resolve(r.score, r.turn, r.game.out));
      if (r.result) r.ready = [false, false];
    }
    publish(r);
  }
}, 1000 / 30);
http.listen(
  Number(process.env.PORT || 4173),
  process.env.HOST || "127.0.0.1",
  () => console.log("Room server ready"),
);
