import { Traveller, type Seat } from "./world/movement";
import * as T from "three";
import { Duel, State, Mode, Shot, axis, clamp, hz, heading } from "./game/duel";
import { defaults, Kit, pens } from "./game/spec";
import { choose } from "./game/ai";
import { Stage, Visual } from "./world/stage";
import { makePen, makeShadow } from "./world/pen";
import { disposeScene } from "./world/surfaces";
import { aimGuide, controls, strikeAt } from "./world/controls";
import { io, Socket } from "socket.io-client";
import { AudioRoom } from "./sound";
export type Panel =
  | "explore"
  | "home"
  | "settings"
  | "collection"
  | "environment"
  | "online"
  | "play"
  | "pause"
  | "help";
type Pref = Visual & {
  sensitivity: number;
  speed: number;
  height: number;
  kits: Kit[];
  names: string[];
  volume: number;
  level: number;
  mute: boolean;
};
export function preferences(): Pref {
  const base = {
    sensitivity: 1,
    speed: 1,
    height: 15.8,
    room: 0,
    time: 1,
    quality: innerWidth < 760 ? 1 : 2,
    reduce: matchMedia("(prefers-reduced-motion:reduce)").matches,
    kits: defaults,
    names: ["Blue", "Red"],
    level: 1,
    volume: 45,
    mute: false,
  };
  try {
    return {
      ...base,
      ...JSON.parse(localStorage.getItem("lastbell3") || "{}"),
    };
  } catch {
    return base;
  }
}
export class Session {
  panel: Panel = "home";
  mode: Mode = "Solo";
  back: Panel = "home";
  d: Duel;
  state: State;
  shot: Shot = { angle: 0, power: 0.74, strike: 0 };
  boost = false;
  focus = 0;
  sound = new AudioRoom();
  nets?: Socket;
  me = 0;
  status = "";
  code = "";
  pending = false;
  netNames: string[] = [];
  ready = false;
  voted = false;
  roundID = 0;
  models: T.Group[] = [];
  shadows: T.Group[] = [];
  indicator = aimGuide();
  yaw = 0.14;
  pitch = 0.34;
  zoom = 1;
  invalidate = true;
  frame = 0;
  last = 0;
  lag = 0;
  think = 0;
  cancel: () => void;
  viewTop = false;
  refresh = () => {};
  constructor(
    public stage: Stage,
    public pref: Pref,
  ) {
    this.d = new Duel(this.mode, pref.kits);
    this.state = this.d.snapshot();
    stage.live.add(this.indicator.root);
    this.shadows = pref.kits.map(() => makeShadow(stage.art));
    stage.live.add(...this.shadows);
    this.rebuild(pref.kits);
    this.cancel = controls(
      stage,
      () =>
        this.canPlay()
          ? {
              pose: this.state.poses[this.state.turn],
              model: this.state.kits[this.state.turn].model,
              shot: this.shot,
            }
          : null,
      (s) => {
        this.shot = s;
        this.changed();
      },
      () => this.flick(),
      (x, y, z) => this.rotate(x, y, z),
      () =>
        this.roaming()
          ? "travel"
          : this.panel === "play"
            ? this.orbiting
              ? "orbit"
              : "aim"
            : "other",
      (dx, dy, zoom) => {
        if (this.roaming()) {
          this.travel.look(dx, dy, this.pref.sensitivity);
          this.travel.magnify(zoom);
        } else if (this.panel === "play") {
          this.stage.orbit(
            dx * this.pref.sensitivity,
            dy * this.pref.sensitivity,
            zoom,
          );
        }
        this.invalidate = true;
      },
    );
    this.sound.light(pref.time);
    this.sound.setVolume(pref.mute ? 0 : pref.volume);
    stage.frame("menu");
    this.frame = requestAnimationFrame(this.tick);
    addEventListener("resize", this.resize);
    addEventListener("keydown", this.keys);
    addEventListener("keyup", this.release);
    addEventListener("blur", this.clear);
    document.addEventListener("pointerlockchange", this.lockChanged);
    document.addEventListener("pointerdown", this.guard, true);
    document.addEventListener("visibilitychange", this.visibility);
  }
  travel = new Traveller();
  spectating = false;
  orbiting = false;
  near?: Seat;
  locked = false;
  roaming() {
    return (
      this.panel === "explore" || (this.panel === "play" && this.spectating)
    );
  }
  release = (e: KeyboardEvent) => this.travel.keys.delete(e.code);
  guard = (e: PointerEvent) => {
    if (!this.roaming() && e.target !== this.stage.canvas) this.cancel();
  };
  clear = () => {
    this.travel.clear();
    this.cancel();
  };
  lockChanged = () => {
    this.locked = document.pointerLockElement === this.stage.canvas;
    if (this.locked && !this.roaming()) document.exitPointerLock();
    if (!this.locked) this.clear();
    this.refresh();
  };
  unlock() {
    this.clear();
    if (document.pointerLockElement === this.stage.canvas)
      document.exitPointerLock();
  }
  transition() {
    this.cancel();
    if (!this.pref.reduce)
      this.stage.canvas.animate([{ opacity: 0.15 }, { opacity: 1 }], {
        duration: 280,
        easing: "ease-out",
      });
    this.changed();
  }
  resetCamera() {
    this.clear();
    if (this.roaming()) {
      this.travel.reset();
      this.travel.eye = this.travel.targetEye = this.pref.height;
      this.travel.position.y = this.pref.height - 7.5;
      this.transition();
    } else {
      this.viewTop = false;
      this.stage.frame("desk");
      this.changed();
    }
  }
  orbit() {
    this.cancel();
    this.orbiting = !this.orbiting;
    this.changed();
  }
  flight() {
    this.clear();
    const t = this.travel;
    if (this.panel === "play" && !this.spectating) {
      this.spectating = true;
      this.orbiting = false;
      t.reset();
      t.position.copy(this.stage.camera.position);
      t.yaw = Math.atan2(t.position.x, t.position.z);
      t.tilt = -Math.atan2(
        t.position.y,
        Math.hypot(t.position.x, t.position.z),
      );
      t.flight();
    } else if (t.mode === "fly") t.stand(this.stage.room);
    else t.flight();
    this.transition();
  }
  returnToDesk() {
    this.unlock();
    this.spectating = this.orbiting = false;
    this.stage.frame(this.viewTop ? "top" : "desk");
    this.transition();
  }
  interact() {
    const t = this.travel;
    if (!this.roaming()) return;
    if (t.mode === "seated") {
      t.stand(this.stage.room);
    } else if (t.mode === "walk") {
      const seat = t.nearest(this.stage.room);
      if (!seat) return;
      this.unlock();
      t.sit(seat);
    }
    this.transition();
  }
  changed() {
    this.invalidate = true;
    this.refresh();
  }
  rebuild(kits: Kit[]) {
    this.models.forEach((o) => {
      this.stage.live.remove(o);
      disposeScene(o);
    });
    this.models = kits.map((k) => makePen(k, this.pref.quality));
    this.stage.live.add(...this.models);
  }
  set(p: Partial<Pref>) {
    this.pref = { ...this.pref, ...p };
    if (p.quality !== undefined) this.stage.scale = 1;
    try {
      localStorage.setItem("lastbell3", JSON.stringify(this.pref));
    } catch {}
    if (p.kits || p.quality !== undefined)
      this.rebuild(
        this.mode === "Online" && this.ready ? this.state.kits : this.pref.kits,
      );
    if ("room" in p || "time" in p || "quality" in p || "reduce" in p)
      this.stage.configure(this.pref);
    this.sound.light(this.pref.time);
    this.sound.setVolume(this.pref.mute ? 0 : this.pref.volume);
    this.changed();
  }
  resize = () => {
    this.cancel();
    this.stage.resize();
    this.changed();
  };
  visibility = () => {
    if (document.hidden) this.unlock();
    this.sound.setVolume(
      document.hidden || this.pref.mute ? 0 : this.pref.volume,
    );
    if (
      document.hidden &&
      this.panel === "play" &&
      this.mode !== "Online" &&
      this.state.phase !== "finished"
    )
      this.open("pause");
  };
  keys = (e: KeyboardEvent) => {
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLSelectElement
    )
      return;
    if (this.roaming()) {
      if (e.key === "Escape") {
        if (this.locked) this.unlock();
        else if (this.spectating) this.returnToDesk();
        else this.open("home");
        return;
      }
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (
        [
          "Space",
          "KeyW",
          "KeyS",
          "KeyA",
          "KeyD",
          "KeyQ",
          "KeyE",
          "KeyC",
          "KeyR",
          "ShiftLeft",
          "ShiftRight",
          "KeyF",
        ].includes(e.code)
      ) {
        e.preventDefault();
        if (e.repeat) return;
        if (e.code === "KeyR") this.resetCamera();
        else if (e.code === "KeyF") this.flight();
        else if (e.code === "KeyE" && this.travel.mode !== "fly")
          this.interact();
        else {
          this.travel.keys.add(e.code);
          if (e.code === "Space") this.travel.jump();
        }
      }
      return;
    }
    if (e.key === "Escape") {
      if (this.panel === "play") this.open("pause");
      else if (this.panel !== "home") this.close();
      return;
    }
    if (
      this.panel !== "play" ||
      ["round", "finished"].includes(this.state.phase)
    )
      return;
    if (!e.repeat && !e.ctrlKey && !e.metaKey) {
      if (e.code === "KeyO") this.orbit();
      if (e.code === "KeyF") this.flight();
      if (e.code === "KeyR") this.resetCamera();
      if (e.key.toLowerCase() === "c") this.camera();
    }
    if (!this.canPlay()) return;
    if (
      e.key === " " &&
      !e.repeat &&
      !(e.target instanceof HTMLButtonElement)
    ) {
      e.preventDefault();
      this.flick();
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const a = this.shot.angle + (e.key === "ArrowLeft" ? -0.035 : 0.035);
      this.shot.angle = Math.atan2(Math.sin(a), Math.cos(a));
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown")
      this.shot.power = clamp(
        this.shot.power + (e.key === "ArrowUp" ? 0.05 : -0.05),
        0.05,
        1,
      );
    this.changed();
  };
  open(panel: Panel) {
    const travel = this.roaming();
    this.unlock();
    if (panel !== "play") {
      this.orbiting = this.spectating = false;
    }
    if (panel === "explore") {
      this.leave();
      this.mode = "Solo";
      this.rebuild(this.pref.kits);
      this.panel = panel;
      this.travel.mode = "walk";
      this.near = undefined;
      this.resetCamera();
      return;
    }
    if (travel) this.transition();
    if (panel === "settings" || panel === "help") this.back = this.panel;
    if (panel === "home") {
      this.leave();
      this.mode = "Solo";
      this.rebuild(this.pref.kits);
    }
    this.panel = panel;
    const v =
      panel === "collection"
        ? "inspect"
        : this.inGame()
          ? this.viewTop
            ? "top"
            : "desk"
          : "menu";
    if (this.stage.free || this.stage.view !== v || travel) this.stage.frame(v);
    this.changed();
  }
  inGame() {
    return (
      this.panel === "play" ||
      this.panel === "pause" ||
      (["help", "settings"].includes(this.panel) && this.back === "pause")
    );
  }
  close() {
    this.open(
      this.panel === "pause"
        ? "play"
        : this.panel === "settings" || this.panel === "help"
          ? this.back
          : "home",
    );
  }
  start(mode: Mode) {
    this.orbiting = this.spectating = false;
    if (this.stage.custom) this.stage.frame("desk");
    this.d.dispose();
    this.d = new Duel(mode, this.pref.kits);
    this.mode = mode;
    this.me = 0;
    this.state = this.d.snapshot();
    this.viewTop = false;
    this.rebuild(this.pref.kits);
    this.aim();
    this.open("play");
  }
  aim() {
    const s = this.state;
    this.shot = {
      angle: heading(s.poses[s.turn], s.poses[1 - s.turn]),
      power: 0.74,
      strike: 0,
    };
    this.boost = false;
    this.think = 0;
    this.lag = 0;
  }
  camera() {
    this.cancel();
    this.viewTop = !this.viewTop;
    this.stage.frame(this.viewTop ? "top" : "desk");
    this.changed();
  }
  rotate(x: number, y: number, z: number) {
    this.yaw += x * 0.012;
    this.pitch += y * 0.015;
    this.zoom = clamp(this.zoom + z, 0.62, 1.79);
    this.changed();
  }
  names() {
    return this.mode === "Online"
      ? this.netNames
      : [
          this.pref.names[0] || "Blue",
          this.bot() ? "CPU" : this.pref.names[1] || "Red",
        ];
  }
  bot() {
    return this.mode === "Solo" || this.mode === "Arcade";
  }
  canPlay() {
    return (
      !this.spectating &&
      !this.orbiting &&
      this.panel === "play" &&
      this.state.phase === "aim" &&
      !this.pending &&
      (!this.bot() || this.state.turn === 0) &&
      (this.mode !== "Online" || (this.ready && this.state.turn === this.me))
    );
  }
  flick() {
    if (!this.canPlay() || this.stage.moving) return;
    this.cancel();
    if (this.mode === "Online") {
      if (!this.nets?.connected) return;
      this.pending = true;
      this.nets.emit("flick", {
        id: this.roundID,
        serial: this.state.serial,
        shot: this.shot,
      });
    } else {
      if (!this.d.shoot(this.shot, this.boost)) return;
      this.state = this.d.snapshot();
    }
    this.sound.tap("fire");
    this.changed();
  }
  next() {
    if (this.mode === "Online") {
      if (this.ready && this.nets?.connected && !this.voted) {
        this.voted = true;
        this.nets.emit("again", this.roundID);
        this.changed();
      }
    } else if (this.state.phase === "finished") this.start(this.mode);
    else if (this.d.next()) {
      this.state = this.d.snapshot();
      this.aim();
      this.changed();
    }
  }
  advance(dt: number) {
    if (this.panel !== "play" || this.mode === "Online") return;
    if (this.bot() && this.d.turn === 1 && this.d.phase === "aim") {
      this.think += dt;
      if (this.think > 0.78) {
        this.d.shoot(
          choose(this.state, this.pref.level),
          this.mode === "Arcade" && this.d.boosts[1],
        );
        this.sound.tap("fire");
      }
    }
    if (this.d.phase !== "moving") return;
    this.lag += dt;
    while (this.lag >= 1 / hz && this.d.phase === "moving") {
      this.d.step();
      this.lag -= 1 / hz;
    }
    const before = this.state;
    this.state = this.d.snapshot();
    this.effects(before);
    if (this.state.phase === "aim") this.aim();
    this.invalidate = true;
    if (before.phase !== this.state.phase) this.refresh();
  }
  effects(before: State) {
    const now = this.state;
    if (now.hit && !before.hit) this.sound.tap("hit");
    if (now.contact && !before.contact) this.sound.tap("wood");
    if (now.phase !== before.phase && ["round", "finished"].includes(now.phase))
      this.sound.tap("fall");
  }
  // Only measure continuously simulated frames. Idle redraws and camera cuts
  // must not influence resolution. Change scale once the shot settles.
  deskScale?: number;
  navActive = false;
  navTimes: number[] = [];
  samples: number[] = [];
  tick = (ms: number) => {
    const dt = Math.min(0.16, (ms - this.last) / 1000);
    this.last = ms;
    const playing = this.state.phase === "moving";
    this.advance(dt);
    if (this.roaming()) {
      this.deskScale ??= this.stage.scale;
      const t = this.travel;
      t.targetEye = this.pref.height;
      const moved = t.step(
        dt,
        this.stage.room,
        this.pref.speed,
        this.pref.reduce,
      );
      const seat = t.mode === "walk" ? t.nearest(this.stage.room) : undefined;
      if (seat !== this.near) {
        this.near = seat;
        this.refresh();
      }
      if (moved || this.invalidate) {
        if (this.navActive && dt > 0) {
          this.navTimes.push(dt);
          const stalled =
            this.navTimes.length >= 3 &&
            this.navTimes.slice(-3).every((d) => d > 0.085);
          if (stalled || this.navTimes.length >= 20) {
            const average =
              this.navTimes.reduce((a, b) => a + b) / this.navTimes.length;
            this.navTimes.length = 0;
            const scale = clamp(
              stalled
                ? 0.52
                : this.stage.scale +
                    (average > 0.044 ? -0.14 : average < 0.021 ? 0.06 : 0),
              0.52,
              1,
            );
            if (this.stage.scale !== scale) {
              this.stage.scale = scale;
              this.stage.resize();
            }
          }
        }
        this.stage.present(t);
        this.invalidate = true;
      }
      this.navActive = moved || this.invalidate;
    } else {
      if (this.deskScale !== undefined) {
        if (this.stage.scale !== this.deskScale) {
          this.stage.scale = this.deskScale;
          this.stage.resize();
        }
        this.deskScale = undefined;
        this.navTimes.length = 0;
      }
      this.navActive = false;
    }
    if (
      playing &&
      this.panel === "play" &&
      !this.roaming() &&
      !this.stage.moving &&
      this.mode !== "Online"
    ) {
      this.samples.push(dt);
      if (this.state.phase !== "moving" && this.samples.length >= 6) {
        const mean =
          this.samples.reduce((x, y) => x + y, 0) / this.samples.length;
        const goal = innerWidth < 760 ? 1 / 30 : 1 / 60;
        const scale = clamp(
          this.stage.scale +
            (mean > goal * 1.35 ? -0.12 : mean < goal * 1.07 ? 0.06 : 0),
          0.66,
          1,
        );
        this.samples = [];
        if (scale !== this.stage.scale) {
          this.stage.scale = scale;
          this.stage.resize();
          this.stage.update(ms, true);
        }
      }
    }
    if (this.stage.moving || this.invalidate) {
      this.stage.update(ms);
      this.paint();
      this.stage.render();
      this.invalidate = false;
    }
    this.frame = requestAnimationFrame(this.tick);
  };
  paint() {
    const inspect = this.panel === "collection",
      match = this.inGame();
    const s = this.state;
    this.models.forEach((model, i) => {
      const sh = this.shadows[i];
      model.visible = !inspect || this.focus === i;
      sh.visible = !inspect;
      if (inspect) {
        model.position.set(0, 0, 0);
        model.rotation.set(this.pitch, this.yaw, 0, "YXZ");
        model.scale.setScalar(this.zoom);
        return;
      }
      model.scale.setScalar(1);
      const { p, q } = s.poses[i];
      if (match) {
        model.position.copy(p);
        model.quaternion.copy(q);
        model.visible = p.y > -0.28;
      } else {
        const phone = this.stage.camera.aspect < 0.86;
        model.position.set(
          phone ? (i ? 0.5 : -0.55) : i ? 1.02 : -0.44,
          pens[this.pref.kits[i].model].r,
          i ? -0.62 : 0.86,
        );
        model.rotation.set(0, i ? 3.44 : 0.31, 0);
      }
      const a = axis(model.quaternion);
      sh.visible =
        model.visible &&
        model.position.y > -0.04 &&
        Math.abs(model.position.x) < 3.2 &&
        Math.abs(model.position.z) < 2.1;
      sh.position.set(model.position.x, 0, model.position.z);
      sh.rotation.y = Math.atan2(-a.z, a.x);
    });
    this.indicator.root.visible = this.canPlay();
    if (this.canPlay())
      this.indicator.set(
        strikeAt(s.poses[s.turn], s.kits[s.turn].model, this.shot.strike),
        this.shot,
      );
  }
  leave() {
    this.nets?.emit("leave");
    this.nets?.disconnect();
    this.nets = undefined;
    this.pending = this.ready = this.voted = false;
    this.code = this.status = "";
  }
  connect(code = "") {
    this.leave();
    this.status = "Connecting…";
    this.changed();
    const sock = (this.nets = io({ forceNew: true }));
    let ticket = "";
    sock.on("connect", () =>
      sock.emit("seat", {
        code: ticket ? this.code : code,
        ticket,
        name: this.pref.names[0],
        kit: this.pref.kits[0],
      }),
    );
    sock.on("seat", (data) => {
      ticket = data.ticket;
      this.code = data.code;
      this.me = data.index;
      this.status = "Waiting for player two";
      this.changed();
    });
    sock.on("connect_error", () => {
      this.status = "Connection unavailable. Retrying…";
      this.changed();
    });
    sock.on("disconnect", () => {
      this.pending = this.ready = false;
      this.status = "Reconnecting…";
      this.changed();
    });
    sock.on("wait", () => {
      this.pending = this.ready = false;
      this.status = "Opponent disconnected. Waiting for return…";
      this.changed();
    });
    sock.on("problem", (message: string) => {
      this.pending = false;
      this.status = message;
      this.changed();
    });
    sock.on("ended", () => {
      this.leave();
      this.open("online");
      this.status = "Room closed. Create or join another match.";
      this.changed();
    });
    sock.on(
      "sync",
      ({ state, names, id }: { state: State; names: string[]; id: number }) => {
        const first = this.panel === "online",
          before = this.state;
        if (first || this.roundID !== id || state.round !== before.round)
          this.voted = false;
        this.roundID = id;
        this.pending = false;
        this.netNames = names;
        this.mode = "Online";
        this.ready = true;
        this.status = "";
        this.state = state;
        if (first) {
          this.viewTop = false;
          this.rebuild(state.kits);
          this.open("play");
        }
        if (state.phase === "aim") this.aim();
        if (!first) this.effects(before);
        this.changed();
      },
    );
  }
  dispose() {
    this.leave();
    cancelAnimationFrame(this.frame);
    removeEventListener("resize", this.resize);
    removeEventListener("keydown", this.keys);
    removeEventListener("keyup", this.release);
    removeEventListener("blur", this.clear);
    document.removeEventListener("pointerlockchange", this.lockChanged);
    document.removeEventListener("pointerdown", this.guard, true);
    document.removeEventListener("visibilitychange", this.visibility);
    this.d.dispose();
    this.stage.dispose();
    this.sound.close();
  }
}
