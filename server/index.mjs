import { createServer } from "node:http";
import { createReadStream, statSync } from "node:fs";
import { extname, resolve, sep } from "node:path";
import { createGzip } from "node:zlib";
import { randomBytes, randomInt } from "node:crypto";
import { Server } from "socket.io";
import { Duel, boot } from "../src/game/duel.ts";
import { colors, pens } from "../src/game/spec.ts";
import { Ratings } from "./league.mjs";
await boot;
const ratings = new Ratings(process.env.RANK_DB || ":memory:");
const root = resolve("dist");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
};
const api = createServer((req, res) => {
  const path = req.url.split("?")[0];
  if (path === "/leaderboard") {
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    return res.end(JSON.stringify(ratings.board()));
  }
  if (path === "/healthz") {
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    return res.end(
      JSON.stringify({
        ok: true,
        version: "5.0.0",
        build: process.env.RENDER_GIT_COMMIT?.slice(0, 12) ?? "local",
      }),
    );
  }
  const file = resolve(root, "." + (path === "/" ? "/index.html" : path)),
    ext = extname(file);
  if (
    !file.startsWith(root + sep) ||
    !mime[ext] ||
    !statSync(file, { throwIfNoEntry: false })?.isFile()
  ) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader("Content-Type", mime[ext]);
  res.setHeader(
    "Cache-Control",
    path.startsWith("/assets/")
      ? "public, max-age=31536000, immutable"
      : ext === ".html"
        ? "no-cache"
        : "public,max-age=86400",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Vary", "Accept-Encoding");
  const src = createReadStream(file);
  if (
    /\bgzip\b/.test(req.headers["accept-encoding"]) &&
    [".js", ".html", ".css"].includes(ext)
  ) {
    res.setHeader("Content-Encoding", "gzip");
    src.pipe(createGzip({ level: 4 })).pipe(res);
  } else src.pipe(res);
});
const origin = process.env.ORIGIN?.replace(/\/$/, "");
const io = new Server(api, {
  maxHttpBufferSize: 4096,
  allowRequest: (req, cb) =>
    cb(null, !origin || !req.headers.origin || origin === req.headers.origin),
});
const rooms = new Map();
const fresh = () =>
  Array.from(
    { length: 6 },
    () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)],
  ).join("");
function settle(room, winner) {
  if (!room.ranked || !room.game || room.result) return;
  clearTimeout(room.clock);
  room.result = ratings.award(room.players, winner);
  room.players.forEach((p, i) => p.socket?.emit("rating", room.result[i]));
}
function forfeit(room, index) {
  if (room.players[1 - index]?.socket) settle(room, 1 - index);
  close(room);
}
function clock(room) {
  clearTimeout(room.clock);
  if (
    !room.ranked ||
    !room.game ||
    room.result ||
    !room.players.every((p) => p.socket)
  )
    return;
  const d = room.game;
  if (d.phase === "aim")
    room.clock = setTimeout(() => forfeit(room, d.turn), 90000);
  if (d.phase === "round")
    room.clock = setTimeout(() => {
      if (room.votes.size === 1) forfeit(room, room.votes.has(0) ? 1 : 0);
      else close(room);
    }, 90000);
}
function sync(room) {
  if (room.ranked && room.game) {
    if (room.game.phase === "finished") settle(room, room.game.winner);
    else if (room.game.phase !== "moving") clock(room);
  }
  if (room.game && room.players.every((p) => p.socket))
    io.to(room.code).emit("sync", {
      id: room.id,
      state: room.game.snapshot(),
      names: room.players.map((p) => p.name),
    });
}
function close(room) {
  if (!rooms.delete(room.code)) return;
  clearTimeout(room.clock);
  clearInterval(room.timer);
  clearTimeout(room.idle);
  room.game?.dispose();
  for (const p of room.players) {
    clearTimeout(p.timeout);
    if (!p.socket) continue;
    p.socket.leave(room.code);
    p.socket.data.room = null;
    p.socket.emit("ended");
  }
}
function touch(room) {
  clearTimeout(room.idle);
  room.idle = setTimeout(() => close(room), 20 * 60 * 1000);
}
function match(room) {
  room.game?.dispose();
  room.id++;
  room.votes.clear();
  room.game = new Duel(
    "Online",
    room.players.map((p) => p.kit),
  );
  sync(room);
}
io.on("connection", (socket) => {
  const error = (msg) => socket.emit("problem", msg);
  let count = 0,
    start = Date.now();
  socket.use((_, next) => {
    if (Date.now() - start > 1000) {
      count = 0;
      start = Date.now();
    }
    if (++count > 25) socket.disconnect(true);
    else next();
  });
  socket.on("seat", (data) => {
    if (
      socket.data.room ||
      !data ||
      typeof data.code !== "string" ||
      data.code.length > 6
    )
      return error("Invalid request.");
    let { code, kit, ticket } = data;
    if (ticket && !code) return socket.emit("ended");
    const ranked = data.ranked === true;
    let room = rooms.get(code);
    if (!ticket && (room?.ranked || (ranked && code)))
      return error("Use ranked matchmaking.");
    if (!room && code)
      return ticket
        ? socket.emit("ended")
        : error("Room not found. Check the code.");
    if (
      !kit ||
      !Number.isInteger(kit.model) ||
      !pens[kit.model] ||
      !Number.isInteger(kit.color) ||
      !colors[kit.color]
    )
      return error("Invalid pen.");
    let profile;
    if (ranked && !ticket) {
      if (socket.data.joinedRanked) return error("Reconnect to queue.");
      socket.data.joinedRanked = true;
      profile = ratings.profile(data.key);
      for (const r of rooms.values()) {
        if (!r.ranked || r.result) continue;
        if (r.players.some((p) => p.profile.id === profile.id))
          return error("Already playing on this profile.");
        if (!room && r.players.length === 1 && r.players[0].socket) room = r;
      }
      socket.emit("profile", profile);
      if (room) code = room.code;
    }
    if (!room) {
      if (rooms.size >= 125) return error("Rooms are busy. Try again shortly.");
      do {
        code = fresh();
      } while (rooms.has(code));
      room = { ranked, code, id: 0, players: [], votes: new Set() };
      rooms.set(code, room);
    }
    let player;
    if (ticket) {
      player = room.players.find((p) => p.ticket === ticket);
      if (!player || player.socket) return socket.emit("ended");
      clearTimeout(player.timeout);
    } else {
      if (room.players.length === 2) return error("This room is full.");
      const index = room.players.length;
      const name =
        (typeof data.name === "string"
          ? data.name
              .trim()
              .replace(/[\u0000-\u001f\u202a-\u202e]/g, "")
              .slice(0, 14)
          : "") || "Player " + (index + 1);
      const first = room.players[0];
      player = {
        ticket: randomBytes(24).toString("hex"),
        profile,
        name: profile
          ? "Player #" + profile.id
          : first?.name === name
            ? name.slice(0, 10) + " 2"
            : name,
        kit: {
          model: kit.model,
          color:
            first?.kit.color === kit.color
              ? (kit.color + 1) % colors.length
              : kit.color,
        },
        index,
      };
      room.players.push(player);
    }
    player.socket = socket;
    socket.data = { room, player };
    socket.join(code);
    touch(room);
    socket.emit("seat", { ticket: player.ticket, index: player.index, code });
    if (room.players.length === 2 && !room.game) match(room);
    else sync(room);
  });
  socket.on("flick", (msg) => {
    const { room, player } = socket.data,
      d = room?.game;
    if (
      !d ||
      !msg ||
      !room.players.every((p) => p.socket) ||
      msg.id !== room.id ||
      msg.serial !== d.serial ||
      player.index !== d.turn ||
      !d.shoot(msg.shot)
    )
      return error("Shot unavailable.");
    clearTimeout(room.clock);
    touch(room);
    sync(room);
    room.timer = setInterval(() => {
      if (!room.players.every((p) => p.socket)) return;
      for (let i = 0; i < 4; i++) d.step();
      if (d.phase !== "moving") clearInterval(room.timer);
      sync(room);
    }, 1000 / 30);
  });
  socket.on("again", (id) => {
    const { room, player } = socket.data,
      d = room?.game;
    if (
      !d ||
      room.id !== id ||
      !room.players.every((p) => p.socket) ||
      !["round", "finished"].includes(d.phase)
    )
      return;
    if (room.ranked && d.phase === "finished") return;
    room.votes.add(player.index);
    if (room.votes.size === 2) {
      room.votes.clear();
      touch(room);
      if (d.phase === "finished") match(room);
      else {
        room.id++;
        d.next();
        sync(room);
      }
    }
  });
  socket.on("leave", () => {
    if (socket.data.room) forfeit(socket.data.room, socket.data.player.index);
  });
  socket.on("disconnect", () => {
    const { room, player } = socket.data;
    if (!room) return;
    if (room.result || (room.ranked && !room.game)) return close(room);
    clearTimeout(room.clock);
    player.socket = null;
    io.to(room.code).emit("wait");
    player.timeout = setTimeout(() => forfeit(room, player.index), 45000);
  });
});
api.listen(
  Number(process.env.PORT || 4173),
  process.env.HOST || "127.0.0.1",
  () => console.log("Last Bell V5 ready"),
);
