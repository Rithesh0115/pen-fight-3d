import { useState, useEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import { create, half, radius } from "../game/physics";
import "./style.css";
import { Settings, effects, clack } from "./sound";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import { Classroom, Instrument, styles, inks } from "./Classroom";
import { Component, createContext, useContext } from "react";
import "./v2.css";
import { ambience } from "./sound";
const initial = {
  gold: false,
  low: innerWidth < 700,
  pen: [1, 0],
  ink: [0, 1],
  names: ["Blue", "Red"],
};
const Options = createContext(initial);
function wood(arena: number) {
  let c = document.createElement("canvas");
  c.width = 1536;
  c.height = 1024;
  let g = c.getContext("2d")!;
  g.fillStyle = "#dca66c";
  g.fillRect(0, 0, 1536, 1024);
  for (let i = 0; i < 9000; i++) {
    let x = Math.random() * 2100 - 600,
      y = Math.random() * 1024;
    g.strokeStyle = i % 2 ? "#70300b0d" : "#fff1c815";
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(
      x + 300,
      y + 8 * Math.sin(y * 0.05),
      x + Math.random() * 900,
      y + 2,
    );
    g.stroke();
  }
  const sheen = g.createLinearGradient(0, 0, 1536, 1024);
  sheen.addColorStop(0, "#ffefc849");
  sheen.addColorStop(0.55, "#9c471324");
  sheen.addColorStop(1, "#783c214f");
  g.fillStyle = sheen;
  g.fillRect(0, 0, 1536, 1024);
  for (let j = 1; j < 5; j++) {
    g.fillStyle = "#71361735";
    g.fillRect(0, j * 205, 1536, 2);
    g.fillStyle = "#fff3c933";
    g.fillRect(0, j * 205 + 2, 1536, 2);
  }
  g.strokeStyle = "#5f321943";
  g.lineWidth = 4;
  g.strokeRect(30, 30, 1476, 964);
  g.setLineDash([14, 18]);
  g.beginPath();
  g.moveTo(32, 512);
  g.lineTo(1504, 512);
  g.stroke();
  g.setLineDash([]);
  g.beginPath();
  g.arc(768, 512, 108, 0, Math.PI * 2);
  g.stroke();
  for (let x of [57, 1479])
    for (let y of [57, 967]) {
      g.fillStyle = "#553420aa";
      g.beginPath();
      g.arc(x, y, 10, 0, 7);
      g.fill();
      g.fillStyle = "#edc998";
      g.fillRect(x - 7, y - 1, 14, 2);
    }
  if (arena) {
    g.fillStyle = arena === 1 ? "#151933" : "#0b604d";
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = arena === 1 ? "#65ebff" : "#e8d399";
    g.lineWidth = 6;
    g.shadowColor = g.strokeStyle;
    g.shadowBlur = arena === 1 ? 22 : 0;
    g.strokeRect(19, 19, 1498, 986);
    g.globalAlpha = 0.38;
    g.beginPath();
    g.arc(768, 512, 154, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = g.strokeStyle;
    g.fillRect(20, 510, 1496, 4);
    if (arena === 1) {
      g.globalAlpha = 0.1;
      for (let x = 0; x < 1536; x += 64) g.fillRect(x, 0, 2, 1024);
      for (let y = 0; y < 1024; y += 64) g.fillRect(0, y, 1536, 2);
    }
  }
  let m = new T.CanvasTexture(c);
  m.colorSpace = T.SRGBColorSpace;
  return m;
}
type Game = ReturnType<typeof create>;
function Scene({
  preview = false,
  showAim,
  game,
  i,
  a,
  p,
  s,
  debug,
  top,
  paused,
  controls,
  update,
}: {
  preview?: boolean;
  showAim?: boolean;
  game: Game;
  i: number;
  a: number;
  p: number;
  s: number;
  debug: boolean;
  top: boolean;
  paused: boolean;
  controls: React.MutableRefObject<
    (el: HTMLCanvasElement, cam: T.PerspectiveCamera) => void
  >;
  update: (v: string) => void;
}) {
  const opt = useContext(Options);
  const size = useThree((x) => x.size),
    cam = useThree((x) => x.camera) as T.PerspectiveCamera;
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    invalidate();
  });
  const fly = useRef<{ from: T.Vector3; to: T.Vector3; start: number } | null>(
      null,
    ),
    lastView = useRef(top);
  const gl = useThree((x) => x.gl);
  useEffect(() => {
    let el = gl.domElement;
    let down = () => {
      if (fly.current) {
        cam.position.copy(fly.current.to);
        cam.lookAt(0, 0, 0);
        cam.updateMatrixWorld();
        fly.current = null;
        invalidate();
      }
      controls.current(el, cam);
    };
    el.addEventListener("pointerdown", down);
    return () => el.removeEventListener("pointerdown", down);
  }, [gl, cam, controls]);
  const bodies = useRef<T.Group[]>([]),
    map = useMemo(() => wood(game.arena), [game.arena]),
    arrow = useMemo(
      () =>
        new T.ArrowHelper(
          new T.Vector3(0, 0, -1),
          new T.Vector3(),
          0.1,
          0xffffff,
        ),
      [],
    );
  useEffect(() => {
    const w = size.width,
      h = size.height,
      aspect = w / h;
    cam.clearViewOffset();
    cam.fov = preview ? 46 : 42;
    const slope = Math.tan((cam.fov * Math.PI) / 360);
    const pitch = top ? Math.PI / 2 - 0.0001 : 1.01;
    const distance =
      Math.max(0.39 / (slope * aspect), (0.29 * Math.sin(pitch)) / slope) +
      0.25 * Math.cos(pitch);
    if (preview) {
      const wide = w > 720,
        offset = wide ? Math.min(400, w * 0.38) / 2 : 0;
      const d = Math.max(0.58, 0.48 / ((slope * (w - offset * 2)) / h));
      cam.position.set(0.19 * d, 0.48 * d, 0.92 * d);
      cam.lookAt(0, 0.105 * d, 0);
      cam.setViewOffset(w, h, -offset, 0, w, h);
    } else {
      const previous = cam.position.clone();
      cam.position.set(
        0,
        distance * Math.sin(pitch),
        distance * Math.cos(pitch),
      );
      cam.lookAt(0, 0, 0);
      fly.current =
        lastView.current !== top && !effects.reduce
          ? {
              from: previous,
              to: cam.position.clone(),
              start: performance.now(),
            }
          : null;
      lastView.current = top;
      invalidate();
    }
    cam.updateProjectionMatrix();
  }, [size, cam, top, preview]);
  useEffect(() => () => map.dispose(), [map]);
  const flash = useRef<T.Mesh<T.RingGeometry, T.MeshBasicMaterial>>(null),
    seen = useRef(game.impact.count),
    age = useRef(1);
  const slab = useMemo(
    () => new RoundedBoxGeometry(0.7, 0.025, 0.5, 3, 0.006),
    [],
  );
  useEffect(() => {
    seen.current = game.impact.count;
    age.current = 1;
  }, [game]);
  useFrame((_, delta) => {
    const transition = fly.current;
    if (transition) {
      const t = Math.min(1, (performance.now() - transition.start) / 320);
      cam.position.lerpVectors(
        transition.from,
        transition.to,
        t * t * (3 - 2 * t),
      );
      cam.lookAt(0, 0, 0);
      if (t >= 1) fly.current = null;
      else _.invalidate();
    }
    if (!paused) game.advance(delta);
    if (game.status() === "Moving" && !paused) _.invalidate();
    const f = flash.current!;
    if (game.impact.count > seen.current) {
      clack();
      age.current = 0;
      f.position.set(game.impact.x, 0.017, game.impact.z);
    }
    seen.current = game.impact.count;
    f.visible = !effects.reduce && age.current < 0.32;
    if (f.visible) {
      age.current += Math.min(0.04, delta);
      f.scale.setScalar(0.012 + 0.16 * age.current);
      f.material.opacity = Math.max(0, 1 - age.current / 0.32);
      _.invalidate();
    }
    update(game.status());
    game.pens.forEach((b, k) => {
      let obj = bodies.current[k];
      obj.position.copy(b.translation());
      obj.quaternion.copy(b.rotation());
      if (preview) obj.rotation.y = k ? -0.42 : 0.25;
      obj.visible = !game.out[k];
    });
    arrow.visible = !preview && (showAim ?? game.status() === "Ready");
    arrow.position
      .set(s * half, 0.009, 0)
      .applyQuaternion(bodies.current[i].quaternion)
      .add(bodies.current[i].position);
    arrow.setDirection(new T.Vector3(Math.sin(a), 0, -Math.cos(a)));
    arrow.setLength(0.04 + p * 0.001, 0.018, 0.015);
  });
  return (
    <>
      <mesh ref={flash} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.91, 1, 48]} />
        <meshBasicMaterial transparent color="#fffce1" depthWrite={false} />
      </mesh>
      <Classroom gold={opt.gold} />
      <hemisphereLight
        args={[opt.gold ? "#ffd2ac" : "#fff8ea", "#927556", 1.55]}
      />
      <directionalLight
        position={[0.2, 0.1, -0.6]}
        intensity={0.7}
        color="#badfff"
      />
      <directionalLight
        position={[-0.3, 0.6, 0.3]}
        color={opt.gold ? "#ffae62" : "#fff6e1"}
        intensity={2.25}
        castShadow={!opt.low}
        shadow-camera-near={0.01}
        shadow-camera-far={2}
        shadow-mapSize={size.width < 600 ? [512, 512] : [1024, 1024]}
        shadow-camera-left={-0.5}
        shadow-camera-right={0.5}
        shadow-camera-top={0.5}
        shadow-camera-bottom={-0.5}
        shadow-bias={-0.0002}
      />
      <mesh position-y={-0.0125} geometry={slab} receiveShadow>
        <meshStandardMaterial map={map} roughness={0.65} />
      </mesh>
      {game.pens.map((_, k) => (
        <group
          key={k}
          ref={(r) => {
            if (r) bodies.current[k] = r;
          }}
        >
          <Instrument ink={opt.ink[k]} style={opt.pen[k]} kit={game.kit} />
          <mesh rotation-x={-Math.PI / 2} position-y={-0.0056}>
            <planeGeometry args={[0.144, 0.013]} />
            <meshBasicMaterial
              transparent
              opacity={0.21}
              color="#361909"
              depthWrite={false}
            />
          </mesh>
          {debug && (
            <mesh>
              <boxGeometry args={[0.145, 0.012, 0.012]} />
              <meshBasicMaterial color="#00ffbc" wireframe depthTest={false} />
            </mesh>
          )}
        </group>
      ))}
      {debug && (
        <mesh position-y={-0.0125}>
          <boxGeometry args={[0.7, 0.025, 0.5]} />
          <meshBasicMaterial wireframe color="#00ffbc" />
        </mesh>
      )}
      <mesh position-y={-0.027}>
        <boxGeometry args={[0.682, 0.01, 0.482]} />
        <meshStandardMaterial color="#482f24" />
      </mesh>
      <primitive object={arrow} />
    </>
  );
}
import { resolve } from "../game/rules";
import { plan } from "../game/ai";
import { kits, arenas, loadStars } from "../game/arcade";
import { io } from "socket.io-client";
type State = {
  code: string;
  turn: number;
  score: number[];
  round: number;
  phase: string;
  result: string;
  seq: number;
  ready: boolean[];
  impact: Game["impact"];
  poses: [T.Vector3, T.Quaternion, boolean][];
};
function Online({ exit }: { exit: () => void }) {
  if (location.protocol === "file:")
    return (
      <main>
        <div className="room">
          <h2>Start the room server</h2>
          <p>
            Run npm start in the extracted project after npm ci and npm run
            build. Open the server address in both browsers.
          </p>
          <button onClick={exit}>Back</button>
        </div>
      </main>
    );
  return <Room exit={exit} />;
}
function Room({ exit }: { exit: () => void }) {
  const opt = useContext(Options);
  const [game] = useState(create),
    [socket] = useState(() => io({ autoConnect: false, forceNew: true })),
    [state, set] = useState<State | null>(null),
    [seat, user] = useState(0),
    [code, input] = useState(""),
    [note, msg] = useState("Connecting…"),
    [connected, link] = useState(false),
    [angle, aim] = useState(0),
    [p, power] = useState(75),
    [s, strike] = useState(0);
  const identity = useRef<{ code: string; key: string; i: number } | null>(
      null,
    ),
    controls = useRef(() => {});
  function command(type: string, extra = {}) {
    if (!socket.connected) return;
    socket
      .timeout(5000)
      .emit(
        "command",
        { type, seq: state?.seq, ...extra },
        (
          err: Error | null,
          v: false | true | { code: string; key: string; i: number },
        ) => {
          if (err || !v) {
            if (type === "resume") {
              identity.current = null;
              set(null);
            }
            msg(
              type === "join"
                ? "Room unavailable. Check the code."
                : "Request failed. Please retry.",
            );
            return;
          }
          msg("");
          if (typeof v === "object") {
            identity.current = v;
            user(v.i);
            aim(v.i ? 180 : 0);
          }
        },
      );
  }
  useEffect(() => {
    socket.on("connect", () => {
      link(true);
      msg("");
      if (identity.current) command("resume", identity.current);
    });
    socket.on("disconnect", () => {
      link(false);
      msg("Connection lost. Reconnecting…");
    });
    socket.on("connect_error", () =>
      msg("Room server unavailable. Check the server and retry."),
    );
    socket.on("closed", () => {
      set(null);
      identity.current = null;
      msg("Room closed.");
    });
    socket.on("state", (v: State) => {
      Object.assign(game.impact, v.impact);
      v.poses.forEach(([pos, q, out], k) => {
        game.pens[k].setTranslation(pos, true);
        game.pens[k].setRotation(q, true);
        game.out[k] = out;
      });
      set(v);
    });
    socket.connect();
    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      setTimeout(() => game.world.free(), 500);
    };
  }, []);
  const active = connected && state?.turn === seat && state.phase === "Ready";
  return (
    <main>
      <header>
        <b>
          Pen Fight <em>Online</em>
        </b>
        <button
          onClick={() => {
            if (state) socket.emit("command", { type: "leave" });
            exit();
          }}
        >
          {state ? "End room" : "Back"}
        </button>
        <Ambience />
        <Settings />
      </header>
      {note && <p role="status">{note}</p>}
      {!state ? (
        <div className="room">
          <h2>Private duel</h2>
          <button
            className="fire"
            disabled={!connected}
            onClick={() => command("create")}
          >
            Create room
          </button>
          <input
            aria-label="Room code"
            placeholder="Room code"
            maxLength={8}
            value={code}
            onChange={(e) => input(e.target.value.trim().toUpperCase())}
          />
          <button
            disabled={!connected || code.length !== 8}
            onClick={() => command("join", { code })}
          >
            Join room
          </button>
        </div>
      ) : (
        <>
          <nav>
            <strong>Blue {state.score[0]}</strong>
            <span>
              Room <b>{state.code}</b>
              <br />
              Round {state.round} · You play {seat ? "Red" : "Blue"}
            </span>
            <strong>{state.score[1]} Red</strong>
          </nav>
          <section>
            <Canvas
              frameloop="demand"
              shadows={!opt.low}
              dpr={opt.low ? 1 : [1, 1.5]}
              camera={{ position: [0, 1, 0.55], near: 0.01, far: 12 }}
            >
              <Scene
                game={game}
                i={seat}
                a={(angle * Math.PI) / 180}
                p={p}
                s={s}
                debug={false}
                top={false}
                paused
                controls={controls}
                update={() => {}}
                showAim={!!active}
              />
            </Canvas>
          </section>
          <div className="hint">
            {state.phase === "Ready"
              ? active
                ? "Your turn"
                : "Opponent’s turn"
              : state.result || state.phase}
            {["Lobby", "Result"].includes(state.phase) && (
              <button
                disabled={!connected || state.ready[seat]}
                onClick={() => command(state.result ? "next" : "ready")}
              >
                {state.ready[seat]
                  ? "Waiting for opponent"
                  : state.result
                    ? state.score.includes(3)
                      ? "Rematch"
                      : "Next round"
                    : "Ready"}
              </button>
            )}
          </div>
          <footer>
            <label>
              Aim · {angle}°
              <input
                type="range"
                min="-180"
                max="180"
                value={angle}
                onChange={(e) => aim(+e.target.value)}
              />
            </label>
            <label>
              Power · {p}%
              <input
                type="range"
                min="5"
                max="100"
                value={p}
                onChange={(e) => power(+e.target.value)}
              />
            </label>
            <div>
              Strike point
              <div>
                {["Back", "Center", "Tip"].map((n, k) => (
                  <button
                    key={n}
                    aria-pressed={s === k - 1}
                    onClick={() => strike(k - 1)}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <button
              className="fire"
              disabled={!active}
              onClick={() =>
                command("shot", { a: (angle * Math.PI) / 180, p, s })
              }
            >
              Flick ↗
            </button>
          </footer>
        </>
      )}
    </main>
  );
}

const RoomSound = createContext<{ on: boolean; toggle: (v: boolean) => void }>({
  on: false,
  toggle: () => {},
});
function App() {
  const [on, toggle] = useState(false);
  useEffect(() => () => ambience(false), []);
  const [opt, set] = useState(initial),
    [route, go] = useState("Home");
  return (
    <RoomSound.Provider value={{ on, toggle }}>
      <Options.Provider value={opt}>
        {route === "Home" ? (
          <Home set={set} play={go} />
        ) : route === "Online" ? (
          <Online exit={() => go("Home")} />
        ) : (
          <Local
            first={route}
            home={() => go("Home")}
            enter={() => go("Online")}
          />
        )}
      </Options.Provider>
    </RoomSound.Provider>
  );
}
function Home({
  set,
  play,
}: {
  set: (v: typeof initial) => void;
  play: (v: string) => void;
}) {
  const opt = useContext(Options),
    [mode, pick] = useState("Solo"),
    [difficulty, choose] = useState("Medium"),
    [edit, select] = useState(-1);
  const [game] = useState(create),
    controls = useRef(() => {});
  useEffect(
    () => () => {
      setTimeout(() => game.world.free(), 500);
    },
    [game],
  );
  function change(field: "names" | "pen" | "ink", value: string | number) {
    const values = [...opt[field]];
    values[edit] = value;
    set({ ...opt, [field]: values });
  }
  const modes = ["Solo", "Local", "Online", "Arcade", "Practice"];
  return (
    <div className="home">
      <div className="vista">
        <Canvas
          frameloop="demand"
          shadows={!opt.low}
          dpr={opt.low ? 1 : [1, 1.5]}
          camera={{ near: 0.01, far: 12 }}
        >
          <Scene
            preview
            game={game}
            i={0}
            a={0}
            p={0}
            s={0}
            controls={controls}
            top={false}
            debug={false}
            paused
            update={() => {}}
          />
        </Canvas>
      </div>
      <div className="sheet">
        <div className="kicker">
          <span>AFTER SCHOOL</span>
          <Settings />
        </div>
        <h1>
          PEN FIGHT <i>3D</i>
        </h1>
        {edit < 0 ? (
          <>
            <h3>Game mode</h3>
            <div className="modes">
              {modes.map((v, k) => (
                <button
                  key={v}
                  aria-pressed={mode === v}
                  onClick={() => pick(v)}
                >
                  {["Solo AI", "2 players", "Online", "Arcade", "Practice"][k]}
                </button>
              ))}
            </div>
            {mode === "Solo" ? (
              <>
                <h3>Difficulty</h3>
                <div className="choices">
                  {["Easy", "Medium", "Hard"].map((v) => (
                    <button
                      key={v}
                      aria-pressed={difficulty === v}
                      onClick={() => choose(v)}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p>
                {
                  (
                    {
                      Local: "Take turns on one device.",
                      Online: "Create or join a room with a code.",
                      Arcade: "Local duel with gear, powers and unlocks.",
                      Practice: "Try either pen and fine-tune your shots.",
                    } as Record<string, string>
                  )[mode]
                }
              </p>
            )}
            <h3>Players & pens</h3>
            <div className="choices">
              {[0, 1].map((n) => (
                <button className="player" key={n} onClick={() => select(n)}>
                  <span style={{ background: inks[opt.ink[n]] }} />
                  {opt.names[n].trim() || ["Blue", "Red"][n]}
                  <small>{styles[opt.pen[n]]} ↗</small>
                </button>
              ))}
            </div>
            <h3>Lighting</h3>
            <div className="choices">
              {["Daylight", "Sunset"].map((v, n) => (
                <button
                  key={v}
                  aria-pressed={+opt.gold === n}
                  onClick={() => set({ ...opt, gold: !!n })}
                >
                  {v}
                </button>
              ))}
            </div>
            <button
              className="launch"
              onClick={() => play(mode === "Solo" ? difficulty : mode)}
            >
              {mode === "Online" ? "Online rooms" : "Start game"} <span>→</span>
            </button>
          </>
        ) : (
          <>
            <h3>Player {edit + 1} · Local name</h3>
            <input
              aria-label="Player name"
              maxLength={10}
              value={opt.names[edit]}
              onChange={(e) => change("names", e.target.value)}
            />
            <h3>Pen design</h3>
            <div className="modes">
              {styles.map((v, n) => (
                <button
                  key={v}
                  aria-pressed={opt.pen[edit] === n}
                  onClick={() => change("pen", n)}
                >
                  {v}
                </button>
              ))}
            </div>
            <h3>Barrel color</h3>
            <div className="choices">
              {inks.map((c, n) => (
                <button
                  key={c}
                  aria-label={
                    ["Blue", "Red", "Green", "Purple", "Amber", "Black"][n]
                  }
                  disabled={opt.ink[1 - edit] === n}
                  style={{ background: c, color: "white" }}
                  onClick={() => change("ink", n)}
                >
                  {opt.ink[edit] === n ? "✓" : " "}
                </button>
              ))}
            </div>
            <p>
              Designs are cosmetic and visible on this device. Online seats stay
              Blue and Red.
            </p>
            <button className="launch" onClick={() => select(-1)}>
              Done
            </button>
          </>
        )}
        <div className="choices options">
          <button
            aria-pressed={opt.low}
            onClick={() => set({ ...opt, low: !opt.low })}
          >
            Graphics · {opt.low ? "Eco" : "High"}
          </button>
          <Ambience />
        </div>
      </div>
    </div>
  );
}
function Ambience() {
  const { on, toggle } = useContext(RoomSound);
  return (
    <button
      aria-pressed={on}
      onClick={() => {
        ambience(!on);
        toggle(!on);
      }}
    >
      Room sound · {on ? "On" : "Off"}
    </button>
  );
}
function Local({
  enter,
  home,
  first,
}: {
  enter: () => void;
  home: () => void;
  first: string;
}) {
  const opt = useContext(Options);
  const names = opt.names.map((n, k) => n.trim() || ["Blue", "Red"][k]);
  const [stars, reward] = useState(loadStars),
    [ability, arm] = useState(""),
    [temporary, temp] = useState(false);

  const [level, setLevel] = useState(first);
  const [round, setRound] = useState(1),
    [score, setScore] = useState([0, 0]),
    [i, select] = useState(0),
    [angle, aim] = useState(0),
    [p, power] = useState(75),
    [s, strike] = useState(0),
    [debug, toggle] = useState(false),
    [status, update] = useState("Moving"),
    [result, end] = useState(""),
    [practice, mode] = useState(first === "Practice"),
    [top, view] = useState(false),
    [paused, pause] = useState(false);
  const pending = useRef(false),
    drag = useRef<null | {
      x: number;
      y: number;
      id: number;
      s: number;
      scale: number;
      origin: T.Vector3;
    }>(null);
  const controls = useRef<
    (el: HTMLCanvasElement, c: T.PerspectiveCamera) => void
  >(() => {});
  const [playing, replace] = useState(() => create(0, 0, first === "Arcade"));
  useEffect(() => {
    return () => {
      const old = playing;
      setTimeout(() => old.world.free(), 500);
    };
  }, [playing]);
  const arcade = level === "Arcade";
  const bot = !arcade && i === 1 && !practice && level !== "Local";
  const canAct = status === "Ready" && !paused && !result;
  useEffect(() => {
    if (!bot || !canAct) return;
    let timer = window.setTimeout(() => {
      if (pending.current || playing.status() !== "Ready") return;
      const shot = plan(playing, level);
      if (playing.fire(1, shot.a, shot.p, 0)) {
        pending.current = true;
        update("Moving");
      }
    }, 1100);
    return () => clearTimeout(timer);
  }, [bot, canAct, level, playing]);
  const ready = !bot && status === "Ready" && !paused && !result;
  function choose(k: number) {
    select(k);
    aim(k ? 180 : 0);
    strike(0);
  }
  function reset(
    r = 1,
    clear = true,
    enabled = arcade,
    arena = playing.arena,
    kit = playing.kit,
  ) {
    arm("");
    drag.current = null;
    pending.current = false;
    pause(false);
    end("");
    update("Moving");
    setRound(r);
    if (clear) setScore([0, 0]);
    choose((r - 1) % 2);
    replace(create(arena, kit, enabled));
  }
  function shoot(deg = angle, pow = p, point = s) {
    if (ready && playing.fire(i, (deg * Math.PI) / 180, pow, point, ability)) {
      arm("");
      pending.current = true;
      update("Moving");
    }
  }
  function frame(v: string) {
    if (v !== status) update(v);
    if (!pending.current || v === "Moving") return;
    pending.current = false;
    if (v === "Reset required") {
      end("Retry round");
      return;
    }
    if (practice) {
      if (v !== "Ready") end(v);
      return;
    }
    const n = resolve(score, i, playing.out);
    if (arcade && n.score.some((x, k) => x > score[k])) {
      reward(stars + 1);
      try {
        localStorage.setItem("pf.stars.v1", String(stars + 1));
      } catch {
        temp(true);
      }
    }
    setScore(n.score);
    end(
      n.result.replace(
        /^(Blue|Red) wins/,
        (_, color) => names[color === "Blue" ? 0 : 1] + " wins",
      ),
    );
    if (!n.result) choose(n.turn);
  }
  const camera = useRef<T.PerspectiveCamera | null>(null);
  controls.current = (_, cam) => {
    camera.current = cam;
  };
  function start(e: React.PointerEvent<HTMLElement>) {
    let cam = camera.current;
    if (!ready || !cam || drag.current || e.button !== 0) return;
    let rect = e.currentTarget.getBoundingClientRect(),
      b = playing.pens[i],
      pos = b.translation(),
      q = b.rotation();
    function project(t: number) {
      let v = new T.Vector3(t, 0, 0)
        .applyQuaternion(new T.Quaternion(q.x, q.y, q.z, q.w))
        .add(pos)
        .project(cam!);
      return new T.Vector2(
        rect.left + ((v.x + 1) * rect.width) / 2,
        rect.top + ((1 - v.y) * rect.height) / 2,
      );
    }
    let center = project(0),
      axis = project(half).sub(center),
      diff = new T.Vector2(e.clientX, e.clientY).sub(center);
    let point = T.MathUtils.clamp(
      diff.dot(axis) / Math.max(0.01, axis.lengthSq()),
      -1,
      1,
    );
    if (diff.sub(axis.multiplyScalar(point)).length() > 24) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      id: e.pointerId,
      s: point,
      scale: Math.min(145, rect.width * 0.23),
      origin: surface(e),
    };
  }
  function surface(e: React.PointerEvent) {
    const r = e.currentTarget.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - r.left) * 2) / r.width - 1,
        1 - ((e.clientY - r.top) * 2) / r.height,
      ),
      camera.current!,
    );
    return (
      ray.ray.intersectPlane(
        new T.Plane(new T.Vector3(0, 1, 0), -0.006),
        new T.Vector3(),
      ) || new T.Vector3()
    );
  }
  function move(e: React.PointerEvent, release = false) {
    let d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (release) drag.current = null;
    let x = d.x - e.clientX,
      y = e.clientY - d.y,
      l = Math.hypot(x, y);
    if (l < 8) return;
    const v = surface(e).sub(d.origin);
    let deg = Math.round((Math.atan2(-v.x, v.z) * 180) / Math.PI),
      pow = Math.max(5, Math.min(100, Math.round((l / d.scale) * 100)));
    aim(deg);
    power(pow);
    strike(d.s);
    if (release) shoot(deg, pow, d.s);
  }
  useEffect(() => {
    let cancel = () => {
      drag.current = null;
    };
    window.addEventListener("blur", cancel);
    return () => window.removeEventListener("blur", cancel);
  }, []);
  let match = score.includes(3);
  return (
    <main>
      <header>
        <b>
          Pen Fight <em>3D</em>
        </b>
        <select
          aria-label="Game mode"
          value={practice ? "Practice" : level}
          onChange={(e) => {
            let v = e.target.value;
            if (v === "Online") {
              enter();
              return;
            }
            mode(v === "Practice");
            setLevel(v);
            reset(1, true, v === "Arcade", 0, 0);
          }}
        >
          {[
            "Easy",
            "Medium",
            "Hard",
            "Arcade",
            "Local",
            "Practice",
            "Online",
          ].map((v) => (
            <option key={v} value={v}>
              {["Arcade", "Local", "Practice", "Online"].includes(v)
                ? v
                : "AI · " + v}
            </option>
          ))}
        </select>
        <button onClick={home}>Menu</button>
        <button onClick={() => reset()}>Reset</button>
        <Settings />
      </header>
      {arcade && (
        <div className="gear">
          <div>
            <span>
              ★ {stars} {temporary ? "(session)" : ""}
            </span>
            <select
              aria-label="Arena"
              value={playing.arena}
              onChange={(e) => reset(1, true, true, +e.target.value)}
            >
              {arenas.map((n, k) => (
                <option key={n} value={k} disabled={k === 2 && stars < 2}>
                  {n}
                  {k === 2 && stars < 2 ? " · 2★" : ""}
                </option>
              ))}
            </select>
            <select
              aria-label="Pen"
              value={playing.kit}
              onChange={(e) =>
                reset(1, true, true, playing.arena, +e.target.value)
              }
            >
              {kits.map((n, k) => (
                <option key={n} value={k} disabled={k === 2 && stars < 1}>
                  {n}
                  {k === 2 && stars < 1 ? " · 1★" : ""}
                </option>
              ))}
            </select>
          </div>
          <small>Local duel · Changing gear restarts the match</small>
        </div>
      )}
      <nav>
        <strong style={{ borderColor: inks[opt.ink[0]] }}>
          {names[0]}　{score[0]}
        </strong>
        <span aria-live="polite">
          {practice ? "Practice" : "Round " + round + " · First to 3"}
          <br />
          {result ||
            (paused
              ? "Paused"
              : bot && canAct
                ? "AI aiming…"
                : ready
                  ? names[i] + " to flick"
                  : "In motion")}
        </span>
        <strong style={{ borderColor: inks[opt.ink[1]] }}>
          {score[1]}　
          {practice || arcade || level === "Local" ? names[1] : "AI"}
        </strong>
      </nav>
      <section
        onPointerDown={start}
        onPointerMove={(e) => move(e)}
        onPointerUp={(e) => move(e, true)}
        onPointerCancel={() => (drag.current = null)}
        onLostPointerCapture={() => (drag.current = null)}
      >
        <Canvas
          frameloop="demand"

          shadows={!opt.low}
          dpr={opt.low ? 1 : [1, 1.5]}
          camera={{ position: [0, 1, 0.55], near: 0.01, far: 12 }}
          fallback={<p>Enable WebGL 2 to play.</p>}
        >
          <Scene
            game={playing}
            i={i}
            a={(angle * Math.PI) / 180}
            {...{ p, s, debug, top, paused, controls }}
            update={frame}
          />
        </Canvas>
        {(paused || result) && (
          <article>
            <b>{result || "Paused"}</b>
            <button
              className="fire"
              onClick={() =>
                paused
                  ? pause(false)
                  : match || practice
                    ? reset()
                    : reset(result === "Retry round" ? round : round + 1, false)
              }
            >
              {paused
                ? "Resume"
                : match
                  ? "Rematch"
                  : practice
                    ? "Reset pens"
                    : result === "Retry round"
                      ? "Retry"
                      : "Next round"}
            </button>
          </article>
        )}
      </section>
      {arcade && (
        <div className="gear">
          <div>
            {["Boost", "Brake"].map((n) => (
              <button
                key={n}
                disabled={!ready || playing.used[i]}
                aria-pressed={ability === n}
                onClick={() => arm(ability === n ? "" : n)}
              >
                {n === "Boost" ? "Boost +25%" : "Brake · stop sooner"}
              </button>
            ))}
          </div>
          <small>
            {playing.used[i]
              ? "Power spent"
              : "One power per player each round"}{" "}
            · 1★ per scored round
          </small>
        </div>
      )}
      <div className="hint">
        {bot
          ? `AI is aiming. You control ${names[0]}.`
          : "Pull back on your pen, then release to flick."}
      </div>
      <footer>
        {practice && (
          <button disabled={!ready} onClick={() => choose(1 - i)}>
            Switch pen
          </button>
        )}
        <label>
          Aim · {angle}°
          <input
            type="range"
            disabled={!ready}
            min="-180"
            max="180"
            value={angle}
            onChange={(e) => aim(+e.target.value)}
          />
        </label>
        <label>
          Power · {p}%
          <input
            type="range"
            disabled={!ready}
            min="5"
            max="100"
            value={p}
            onChange={(e) => power(+e.target.value)}
          />
        </label>
        <div>
          Strike point
          <div>
            {["Back", "Center", "Tip"].map((n, k) => (
              <button
                disabled={!ready}
                key={n}
                aria-pressed={Math.round(s) === k - 1}
                onClick={() => strike(k - 1)}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        <button className="fire" disabled={!ready} onClick={() => shoot()}>
          Flick ↗
        </button>
      </footer>
      <aside>
        <label>
          <input
            type="checkbox"
            checked={debug}
            onChange={() => toggle(!debug)}
          />{" "}
          Colliders
        </label>
        <Ambience />
        <button onClick={() => view(!top)}>
          {top ? "Angled" : "Top view"}
        </button>
        <button
          disabled={!!result}
          onClick={() => {
            drag.current = null;
            pause(!paused);
          }}
        >
          {paused ? "Continue" : "Pause"}
        </button>
      </aside>
    </main>
  );
}
function Unsupported() {
  return (
    <div className="unsupported">
      <div>
        <h1>Pen Fight 3D</h1>
        <h2>Classroom Edition</h2>
        <p>
          This game needs WebGL 2. Enable graphics acceleration in your browser
          and restart it, or try another device.
        </p>
        <button className="fire" onClick={() => location.reload()}>
          Retry
        </button>
      </div>
    </div>
  );
}
class GameBoundary extends Component<
  { children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="unsupported">
        <div>
          <h1>Game interrupted</h1>
          <p>The game could not render. Check WebGL 2 support and reload.</p>
          <button className="fire" onClick={() => location.reload()}>
            Reload
          </button>
        </div>
      </div>
    ) : (
      this.props.children
    );
  }
}
const root = createRoot(document.querySelector("#root")!);
function supported() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}
if (!supported()) root.render(<Unsupported />);
else
  R.init()
    .then(() =>
      root.render(
        <GameBoundary>
          <App />
        </GameBoundary>,
      ),
    )
    .catch(() => root.render("Physics failed to load. Reload to retry."));
