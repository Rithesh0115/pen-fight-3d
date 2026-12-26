import { field, nearestTarget, ladder, missions } from "./game/league";
import { trainingProps } from "./world/shotEffects";
import { Cup, Highlight } from "./game/highlights";
import { equipped } from "./game/duel";
import { ShotEffects } from "./world/shotEffects";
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
  | "league"
  | "ranked"
  | "tournament"
  | "upgrades"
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
  career: number;
  badges: number;
  points: number;
  ability: number;
  cinema: boolean;
  showHand: boolean;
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
    points: 0,
    career: 0,
    badges: 0,
    ability: 0,
    cinema: true,
    showHand: true,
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
  ranked = false;
  rating = "";
  pilot = "";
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
  extras = new ShotEffects();
  cup?: Cup;
  prediction = true;
  event = 0;
  precision = false;
  props = trainingProps();
  seatView() {
    this.clear();
    const s = this.state;
    const eye = new T.Vector3().copy(s.poses[s.turn].p);
    const target = eye
      .clone()
      .add(
        new T.Vector3(
          Math.cos(this.shot.angle),
          0,
          Math.sin(this.shot.angle),
        ).multiplyScalar(2),
      );
    this.stage.seated(eye, target);
    this.cameraPanel = false;
    this.viewTop = false;
    this.changed();
  }
  togglePrecision() {
    this.clear();
    this.cameraPanel = false;
    this.precision = !this.precision;
    this.changed();
  }
  lastShot?: Highlight;
  replay?: { time: number; start: number; end: number; cinema: boolean };
  windup?: { shot: Shot; boost: boolean; time: number };
  released?: { shot: Shot; index: number };
  get ability() {
    return equipped(this.pref.ability, this.pref.points);
  }
  get canReplay() {
    return (
      this.mode !== "Challenge" &&
      !!this.lastShot &&
      !this.windup &&
      this.mode !== "Online" &&
      !this.spectating &&
      this.state.phase !== "moving"
    );
  }
  showReplay(cinema = false) {
    if (!this.canReplay || !this.lastShot || this.panel !== "play") return;
    const clip = this.lastShot;
    const fall = clip.fall;
    const start = cinema && fall ? Math.max(0, fall.tick / hz - 0.48) : -0.2;
    const end =
      cinema && fall
        ? Math.min(clip.duration, fall.tick / hz + 0.12)
        : clip.duration;
    this.clear();
    this.cameraPanel = false;
    this.replay = { time: start, start, end, cinema };
    this.changed();
  }
  endReplay() {
    this.replay = undefined;
    this.changed();
  }
  resetClip() {
    this.lastShot = this.windup = this.replay = this.released = undefined;
  }
  begin(shot: Shot, boost: boolean) {
    if (this.pref.showHand && !this.pref.reduce && !this.spectating) {
      this.windup = { shot: { ...shot }, boost, time: -0.2 };
      this.changed();
    } else this.releaseShot(shot, boost);
  }
  releaseShot(shot: Shot, boost: boolean) {
    if (!this.d.shoot(shot, boost, this.ability)) return;
    this.lastShot = new Highlight(this.state.poses, this.lastShot?.broken);
    this.released = { shot, index: this.d.turn };
    this.state = this.d.snapshot();
    this.sound.tap("fire");
    this.changed();
  }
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
    stage.live.add(
      this.indicator.root,
      this.extras.root,
      this.props.eraser,
      this.props.rail,
    );
    this.shadows = pref.kits.map(() => makeShadow(stage.art));
    stage.live.add(...this.shadows);
    this.rebuild(pref.kits);
    this.cancel = controls(
      stage,
      () =>
        this.canPlay() && !this.cameraKeys.size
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
          : this.cameraActive()
            ? this.cameraPanel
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
  cameraKeys = new Set<string>();
  cameraPanel = false;
  cameraActive() {
    return (
      this.panel === "play" &&
      !this.replay &&
      !this.spectating &&
      !["round", "finished"].includes(this.state.phase)
    );
  }
  cameraStep() {
    const k = this.cameraKeys;
    return [
      Number(k.has("KeyD")) - Number(k.has("KeyA")),
      Number(k.has("KeyW")) - Number(k.has("KeyS")),
      Number(k.has("KeyE")) - Number(k.has("KeyQ")),
    ] as const;
  }
  pressCamera(code: string) {
    if (!this.cameraActive() || this.cameraKeys.has(code)) return;
    this.cancel();
    this.cameraKeys.add(code);
    this.stage.moveMatch(...this.cameraStep(), 0.32 * this.pref.speed);
    this.invalidate = true;
  }
  releaseCamera(code: string) {
    this.cameraKeys.delete(code);
  }
  near?: Seat;
  locked = false;
  roaming() {
    return (
      this.panel === "explore" || (this.panel === "play" && this.spectating)
    );
  }
  release = (e: KeyboardEvent) => {
    this.travel.keys.delete(e.code);
    this.releaseCamera(e.code);
  };
  guard = (e: PointerEvent) => {
    if (!this.roaming() && e.target !== this.stage.canvas) this.cancel();
  };
  clear = () => {
    this.travel.clear();
    this.cameraKeys.clear();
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
    this.cameraKeys.clear();
    this.precision = false;
    this.cameraPanel = !this.cameraPanel;
    this.changed();
  }
  flight() {
    this.clear();
    const t = this.travel;
    if (this.panel === "play" && !this.spectating) {
      this.spectating = true;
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
    this.spectating = false;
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
    while (this.shadows.length < kits.length) {
      const shadow = makeShadow(this.stage.art);
      this.shadows.push(shadow);
      this.stage.live.add(shadow);
    }
    this.shadows.forEach((sh, i) => (sh.visible = i < kits.length));
    this.models = kits.map((k) => makePen(k, this.pref.quality));
    this.stage.live.add(...this.models);
  }
  set(p: Partial<Pref>) {
    this.pref = { ...this.pref, ...p };
    if (p.quality !== undefined) {
      this.orbitScale = undefined;
      this.stage.scale = 1;
    }
    try {
      localStorage.setItem("lastbell3", JSON.stringify(this.pref));
    } catch {}
    if (p.kits || p.quality !== undefined)
      this.rebuild(this.inGame() ? this.state.kits : this.pref.kits);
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
    if (this.replay) {
      if (e.key === "Escape") this.endReplay();
      return;
    }
    if (
      (e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement) &&
      (this.panel !== "play" ||
        ![
          "KeyA",
          "KeyD",
          "KeyW",
          "KeyS",
          "KeyQ",
          "KeyE",
          "KeyR",
          "KeyC",
          "KeyF",
          "KeyO",
          "KeyV",
          "KeyP",
          "Escape",
        ].includes(e.code))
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
      if (this.precision && this.panel === "play") {
        this.togglePrecision();
        return;
      }
      if (this.panel === "play") this.open("pause");
      else if (this.panel !== "home") this.close();
      return;
    }
    if (
      this.panel !== "play" ||
      ["round", "finished"].includes(this.state.phase)
    )
      return;
    if (
      !e.altKey &&
      !e.ctrlKey &&
      !e.metaKey &&
      ["KeyW", "KeyA", "KeyS", "KeyD", "KeyQ", "KeyE"].includes(e.code)
    ) {
      e.preventDefault();
      this.pressCamera(e.code);
      return;
    }
    if (!e.repeat && !e.ctrlKey && !e.metaKey) {
      if (e.code === "KeyV" && this.state.phase === "aim") this.seatView();
      if (e.code === "KeyP" && this.canPlay()) this.togglePrecision();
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
      this.precision = false;
      this.replay = undefined;
      this.cameraPanel = false;
      this.spectating = false;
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
    if (panel === "settings" || panel === "help" || panel === "upgrades")
      this.back = this.panel;
    if (panel === "home" || panel === "league" || panel === "ranked") {
      this.leave();
      if (panel === "home") this.mode = "Solo";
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
      this.panel === "upgrades" ||
      (["help", "settings"].includes(this.panel) && this.back === "pause")
    );
  }
  close() {
    this.open(
      this.panel === "pause"
        ? "play"
        : this.panel === "settings" ||
            this.panel === "help" ||
            this.panel === "upgrades"
          ? this.back
          : "home",
    );
  }
  start(mode: Mode, cup?: Cup, event = 0) {
    this.event = event;
    this.precision = false;
    this.resetClip();
    this.cup = cup;
    this.samples = [];
    this.cameraPanel = false;
    this.spectating = false;
    if (this.stage.custom) this.stage.frame("desk");
    this.d.dispose();
    const kits =
      mode === "Royale"
        ? field(this.pref.kits[0], event || 4)
        : mode === "Challenge"
          ? defaults
          : mode === "Career"
            ? [
                this.pref.kits[0],
                {
                  model: [0, 3, 5, 2][event],
                  color: (this.pref.kits[0].color + 1) % 8,
                },
              ]
            : this.pref.kits;
    this.d = new Duel(mode, kits, undefined, event);
    this.mode = mode;
    this.me = 0;
    this.state = this.d.snapshot();
    this.viewTop = false;
    this.rebuild(kits);
    this.aim();
    this.open("play");
  }
  aim() {
    const s = this.state;
    this.shot = {
      angle:
        this.mode === "Royale"
          ? nearestTarget(s)
          : heading(s.poses[s.turn], s.poses[1 - s.turn]),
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
    if (this.cup) return this.cup.pair;
    if (this.mode === "Career")
      return [this.pref.names[0] || "Blue", ladder[this.event].name];
    if (this.mode === "Royale")
      return [
        this.pref.names[0] || "Blue",
        "Ravi",
        "Dev",
        "Isha",
        "Meera",
        "Adil",
        "Noor",
        "Sana",
      ].slice(0, this.state.poses.length);
    if (this.mode === "Challenge") return ["You", "Target"];
    return this.mode === "Online"
      ? this.netNames
      : [
          this.pref.names[0] || "Blue",
          this.bot() ? "CPU" : this.pref.names[1] || "Red",
        ];
  }
  bot() {
    return ["Solo", "Arcade", "Career", "Royale"].includes(this.mode);
  }
  canPlay() {
    return (
      !this.windup &&
      !this.replay &&
      !this.spectating &&
      this.panel === "play" &&
      this.state.phase === "aim" &&
      !this.pending &&
      (!this.bot() || this.state.turn === 0) &&
      (this.mode !== "Online" || (this.ready && this.state.turn === this.me))
    );
  }
  flick() {
    if (!this.canPlay()) return;
    this.precision = false;
    this.stage.holdMatchView();
    this.cancel();
    if (this.mode === "Online") {
      if (!this.nets?.connected) return;
      this.pending = true;
      this.nets.emit("flick", {
        id: this.roundID,
        serial: this.state.serial,
        shot: this.shot,
      });
      this.sound.tap("fire");
      this.changed();
    } else this.begin(this.shot, this.boost);
  }
  next() {
    if (this.mode === "Online") {
      if (this.ready && this.nets?.connected && !this.voted) {
        this.voted = true;
        this.nets.emit("again", this.roundID);
        this.changed();
      }
    } else if (this.state.phase === "finished") {
      if (this.cup) {
        this.cup.record(this.state.winner);
        if (this.cup.winners.length === 3) {
          this.open("tournament");
          return;
        }
      }
      if (this.mode === "Challenge" || this.mode === "Career") {
        const max = this.mode === "Career" ? ladder.length : missions.length;
        const next = this.event + Number(this.state.winner === 0);
        if (next >= max) this.open("league");
        else this.start(this.mode, undefined, next);
      } else this.start(this.mode, this.cup, this.event);
    } else if (this.d.next()) {
      this.resetClip();
      this.state = this.d.snapshot();
      this.aim();
      this.changed();
    }
  }
  advance(dt: number) {
    if (this.panel !== "play" || this.mode === "Online") return;
    if (this.replay) {
      this.replay.time += dt * 0.35;
      this.invalidate = true;
      if (this.replay.time >= this.replay.end) this.endReplay();
      return;
    }
    if (this.windup) {
      this.windup.time += dt;
      this.invalidate = true;
      if (this.windup.time < 0) return;
      const { shot, boost, time } = this.windup;
      this.windup = undefined;
      this.releaseShot(shot, boost);
      dt = time;
    }
    if (this.bot() && this.d.turn !== 0 && this.d.phase === "aim") {
      this.think += dt;
      if (this.think > 0.78) {
        this.begin(
          this.mode === "Royale"
            ? {
                angle: nearestTarget(this.state),
                power: 0.69 + Math.random() * 0.31,
                strike: (Math.random() - 0.5) * 0.7,
              }
            : choose(
                this.state,
                this.mode === "Career"
                  ? ladder[this.event].level
                  : this.pref.level,
              ),
          this.mode === "Arcade" && this.d.boosts[1],
        );
        return;
      }
    }
    if (this.d.phase !== "moving") return;
    this.lag += dt;
    while (this.lag >= 1 / hz && this.d.phase === "moving") {
      this.d.step();
      this.lastShot?.record(
        this.d.pose(),
        this.state.kits,
        this.mode === "Practice",
      );
      this.lag -= 1 / hz;
    }
    const before = this.state;
    this.state = this.d.snapshot();
    this.effects(before);
    if (this.state.phase === "aim") this.aim();
    if (this.state.phase === "round" || this.state.phase === "finished") {
      if (this.state.winner === 0 && this.state.phase === "finished") {
        if (this.mode === "Career")
          this.set({ career: Math.max(this.pref.career, this.event + 1) });
        if (this.mode === "Challenge")
          this.set({ badges: this.pref.badges | (1 << this.event) });
      }
      if (this.mode === "Arcade" && this.state.winner === 0)
        this.set({ points: this.pref.points + 1 });
      if (this.lastShot?.fall && this.pref.cinema && !this.pref.reduce)
        this.showReplay(true);
    }
    this.invalidate = true;
    if (before.phase !== this.state.phase) this.refresh();
  }
  effects(before: State) {
    const now = this.state;
    if (!(
      (now.hit && !before.hit) ||
      (now.contact && !before.contact) ||
      now.phase !== before.phase
    ))
      return;
    const pos = now.poses[before.turn].p;
    const pan = this.stage?.camera
      ? clamp(new T.Vector3().copy(pos).project(this.stage.camera).x, -1, 1)
      : 0;
    if (now.hit && !before.hit) this.sound.tap("hit", pan);
    if (now.contact && !before.contact) this.sound.tap("wood", pan);
    if (now.phase !== before.phase && ["round", "finished"].includes(now.phase))
      this.sound.tap("fall", pan);
  }
  // Only measure continuously simulated frames. Idle redraws and camera cuts
  // must not influence resolution. Change scale once the shot settles.
  deskScale?: number;
  navActive = false;
  navTimes: number[] = [];
  samples: number[] = [];
  orbitFrames = 0;
  lastOrbit = 0;
  orbitScale?: number;
  // Preserve the actual CSS projection when changing drawing-buffer resolution.
  adaptCamera(ms: number) {
    if (this.stage.custom && this.stage.moving && !this.roaming()) {
      const elapsed = ms - this.lastOrbit;
      this.lastOrbit = ms;
      this.orbitFrames =
        elapsed > 45 && elapsed <= 350 ? this.orbitFrames + 1 : 0;
      if (
        this.orbitFrames >= 3 &&
        this.orbitScale === undefined &&
        this.stage.scale > 0.67
      ) {
        this.orbitScale = this.stage.scale;
        this.stage.scale = 0.67;
        this.stage.resize();
      }
    } else if (
      this.orbitScale !== undefined &&
      (ms - this.lastOrbit > 240 || !this.stage.custom || this.roaming())
    ) {
      this.stage.scale = this.orbitScale;
      this.orbitScale = undefined;
      this.orbitFrames = 0;
      this.stage.resize();
      this.invalidate = true;
    }
  }
  tick = (ms: number) => {
    const dt = Math.min(0.16, (ms - this.last) / 1000);
    this.last = ms;
    const playing = this.state.phase === "moving";
    this.advance(dt);
    if (!this.cameraActive()) this.cameraKeys.clear();
    if (this.cameraActive() && this.cameraKeys.size) {
      if (this.stage.moveMatch(...this.cameraStep(), dt * 5 * this.pref.speed))
        this.invalidate = true;
    }
    this.adaptCamera(ms);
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
      const clip = this.lastShot,
        r = this.replay;
      if (r?.cinema && clip?.fall) {
        const edge = clip.poses[clip.fall.tick][clip.fall.index].p;
        this.stage.render(edge, (r.time - r.start) / (r.end - r.start));
      } else this.stage.render();
      this.invalidate = false;
    }
    this.frame = requestAnimationFrame(this.tick);
  };
  paint() {
    const inspect = this.panel === "collection",
      match = this.inGame();
    const s = this.state;
    const { rail, eraser } = this.props;
    rail.visible = match && !!this.d.rail && this.mode === "Challenge";
    eraser.visible = match && !!this.d.eraser && this.mode === "Challenge";
    if (eraser.visible) {
      eraser.position.copy(this.d.eraser!.translation());
      eraser.quaternion.copy(this.d.eraser!.rotation());
      if (eraser.position.y < -0.55) eraser.visible = false;
    }
    const clip = this.lastShot,
      time = this.replay?.time ?? clip?.duration ?? 0;
    const poses = this.replay && clip ? clip.sample(time) : s.poses;
    this.extras.preview(
      s,
      this.shot,
      this.canPlay() && this.mode === "Practice" && this.prediction,
    );
    this.extras.chalk(
      match && this.mode === "Practice",
      clip,
      time,
      this.pref.reduce,
    );
    const preview = this.canPlay() && this.precision;
    const index = preview || this.windup ? s.turn : (this.released?.index ?? 0);
    const handVisible =
      match &&
      !this.spectating &&
      this.pref.showHand &&
      !this.pref.reduce &&
      (preview ||
        this.windup ||
        (this.released && (this.replay || s.phase === "moving")));
    this.extras.poseHand(
      preview || this.windup ? s.poses : (clip?.poses[0] ?? s.poses),
      index,
      s.kits[index].model,
      preview
        ? this.shot
        : (this.windup?.shot ?? this.released?.shot ?? this.shot),
      handVisible ? (preview ? -0.2 : (this.windup?.time ?? time)) : 1,
    );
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
      const { p, q } = poses[i];
      if (match) {
        model.position.copy(p);
        model.quaternion.copy(q);
        model.visible = p.y > (this.replay ? -5 : -0.28);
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
    this.ranked = false;
    this.rating = this.pilot = "";
    this.cup = undefined;
    this.precision = false;
    this.resetClip();
    this.nets?.emit("leave");
    this.nets?.disconnect();
    this.nets = undefined;
    this.pending = this.ready = this.voted = false;
    this.code = this.status = "";
  }
  connect(code = "", ranked = false) {
    this.leave();
    this.ranked = ranked;
    this.status = "Connecting…";
    this.changed();
    const sock = (this.nets = io({ forceNew: true }));
    let ticket = "";
    let key = "";
    if (ranked)
      try {
        key = localStorage.getItem("pf5Token") || "";
      } catch {}
    sock.on("profile", (profile) => {
      this.pilot = "Player #" + profile.id + " · " + profile.rating + " Elo";
      key = profile.token;
      try {
        localStorage.setItem("pf5Token", key);
      } catch {}
      this.changed();
    });
    sock.on("rating", (r) => {
      this.rating =
        "Player #" +
        r.id +
        " · " +
        r.rating +
        " Elo (" +
        (r.delta >= 0 ? "+" : "") +
        r.delta +
        ")";
      this.changed();
    });
    sock.on("connect", () =>
      sock.emit("seat", {
        ranked,
        key,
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
      this.status = ranked
        ? "Looking for an opponent…"
        : "Waiting for player two";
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
      const result = this.rating;
      this.leave();
      this.open(ranked ? "ranked" : "online");
      this.status = ranked
        ? result || "Ranked match closed."
        : "Room closed. Create or join another match.";
      this.changed();
    });
    sock.on(
      "sync",
      ({ state, names, id }: { state: State; names: string[]; id: number }) => {
        const first = this.panel === "online" || this.panel === "ranked",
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
