import { Navigation, Fullscreen } from "./navigation";
import React, { useReducer, useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { boot } from "./game/duel";
import { Session, preferences } from "./session";
import { Stage } from "./world/stage";
import { loadArt, rooms, lights } from "./world/surfaces";
import { pens, colors } from "./game/spec";
import "./style.css";

const paths = {
  compass: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16.5 7.5l-3 6-6 3 3-6z",
  settings:
    "M4 7h7m4 0h5M4 17h3m4 0h9M15 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0M11 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  camera: "M3 8h4l2-3h6l2 3h4v12H3zM16 14a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  pause: "M8 5v14M16 5v14",
  back: "M20 12H4m7-7-7 7 7 7",
  pen: "M4 16 16 4l4 4L8 20l-5 1zM13 7l4 4M5 16l3 3",
  globe:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20",
  people:
    "M10 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0M2 19q0-5 5-5t5 5m3-14q6 3 0 6m1 3q5 0 5 5",
  aim: "M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v6M12 17v6M1 12h6m10 0h6",
  room: "M3 21V4h18v17M1 21h22M12 4v17M3 12h18",
  bolt: "M14 2 4 14h7l-1 8L21 9h-8z",
  arrow: "M3 12h18m-7-7 7 7-7 7",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 0-1 2m0 3h.01",
};
function Icon({ id }: { id: keyof typeof paths }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={id === "pause" ? 3 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[id]} />
    </svg>
  );
}
function Brand() {
  return (
    <div className="brand">
      Pen Fight <b>3D</b>
    </div>
  );
}
function Options({
  items,
  active,
  on,
}: {
  items: string[];
  active: number;
  on: (i: number) => void;
}) {
  return (
    <div className="choices">
      {items.map((t, i) => (
        <button key={t} aria-pressed={i === active} onClick={() => on(i)}>
          {t}
        </button>
      ))}
    </div>
  );
}
function App({ g }: { g: Session }) {
  const [, refresh] = useReducer((n) => n + 1, 0);
  g.refresh = refresh;
  const [code, setCode] = useState(""),
    [copied, copy] = useState(false);
  const p = g.pref,
    s = g.state,
    match = g.inGame(),
    names = g.names(),
    panel = g.panel,
    kit = p.kits[g.focus],
    spec = pens[kit.model];
  const icon = (id: keyof typeof paths, title: string, on: () => void) => (
    <button className="icon" title={title} aria-label={title} onClick={on}>
      <Icon id={id} />
    </button>
  );
  const primary = (t: string, on: () => void) => (
    <button className="primary" onClick={on}>
      {t}
      <Icon id="arrow" />
    </button>
  );
  const close = () => g.close();
  const updateKit = (k: Partial<typeof kit>) =>
    g.set({ kits: p.kits.map((v, i) => (i === g.focus ? { ...v, ...k } : v)) });
  const nameField = (i: number) => (
    <input
      aria-label={"Player " + (i + 1) + " name"}
      maxLength={14}
      value={p.names[i]}
      placeholder={"Player " + (i + 1)}
      onChange={(e) =>
        g.set({ names: p.names.map((n, j) => (j === i ? e.target.value : n)) })
      }
    />
  );
  const own = g.canPlay();
  const title =
    s.winner < 0
      ? "Draw"
      : names[s.winner] +
        (s.phase === "finished" ? " wins the match" : " scores");
  useEffect(() => {
    const unlock = () => g.sound.unlock();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);
  return (
    <main
      className={p.reduce ? "reduced" : ""}
      onClickCapture={(e) => {
        if ((e.target as Element).closest("button")) g.sound.tap("ui");
      }}
    >
      {panel === "home" && (
        <section className="home">
          <nav>
            {icon("help", "How to play", () => g.open("help"))}
            {icon("settings", "Settings", () => g.open("settings"))}
          </nav>
          <div className="menu">
            <Brand />
            <div className="solo">
              {primary("Start match", () => g.start("Solo"))}
              <Options
                items={["Easy", "Medium", "Hard"]}
                active={p.level}
                on={(level) => g.set({ level })}
              />
            </div>
            <div className="modes">
              <button
                onClick={() => {
                  setCode("");
                  copy(false);
                  g.open("online");
                }}
              >
                <Icon id="globe" />
                Play online
              </button>
              <button onClick={() => g.start("Local")}>
                <Icon id="people" />
                Local duel
              </button>
              <button onClick={() => g.start("Practice")}>
                <Icon id="aim" />
                Practice
              </button>
              <button onClick={() => g.start("Arcade")}>
                <Icon id="bolt" />
                Arcade
              </button>
            </div>
            <button className="explore" onClick={() => g.open("explore")}>
              <Icon id="compass" /> Explore classroom <Icon id="arrow" />
            </button>
            <div className="links">
              <button onClick={() => g.open("collection")}>
                <Icon id="pen" />
                Pen collection
              </button>
              <button
                aria-label={"Environment · " + rooms[p.room]}
                onClick={() => g.open("environment")}
              >
                <Icon id="room" />
                {rooms[p.room]}
              </button>
            </div>
          </div>
        </section>
      )}
      {panel === "collection" && (
        <section className="collection">
          <header>
            {icon("back", "Back", close)}
            <h2>Pen collection</h2>
          </header>
          <div className="inspect">
            <div className="zoom">
              <button
                aria-label="Zoom out"
                onClick={() => g.rotate(0, 0, -0.15)}
              >
                −
              </button>
              <span>Drag to rotate</span>
              <button aria-label="Zoom in" onClick={() => g.rotate(0, 0, 0.15)}>
                +
              </button>
            </div>
            <div className="glass">
              <div className="row">
                <Options
                  items={["Player 1", "Player 2"]}
                  active={g.focus}
                  on={(i) => {
                    g.focus = i;
                    g.changed();
                  }}
                />
                {nameField(g.focus)}
              </div>
              <div className="picker">
                <button
                  aria-label="Previous pen"
                  onClick={() => updateKit({ model: (kit.model + 5) % 6 })}
                >
                  ‹
                </button>
                <div>
                  <h2>{spec.name}</h2>
                  <small>
                    {spec.g} g · {spec.length * 100} mm · Grip Ø{" "}
                    {(spec.r * 200).toFixed(1)} mm
                  </small>
                </div>
                <button
                  aria-label="Next pen"
                  onClick={() => updateKit({ model: (kit.model + 1) % 6 })}
                >
                  ›
                </button>
              </div>
              <div className="colors">
                {colors.map((color, i) => (
                  <button
                    key={i}
                    style={{ background: color }}
                    aria-label={
                      ["Blue", "Red", "Teal", "Purple", "Orange", "Black"][i]
                    }
                    aria-pressed={kit.color === i}
                    onClick={() => updateKit({ color: i })}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>
      )}
      {panel === "environment" && (
        <section>
          <header>
            {icon("back", "Back", close)}
            <h2>Environment</h2>
          </header>
          <div className="glass selector">
            <Options
              items={rooms}
              active={p.room}
              on={(room) => g.set({ room })}
            />
            <Options
              items={lights}
              active={p.time}
              on={(time) => g.set({ time })}
            />
          </div>
        </section>
      )}
      {g.roaming() && <Navigation g={g} />}
      {match && panel === "play" && !g.spectating && (
        <>
          <header className="gamehead">
            <Brand />
          </header>
          <nav>
            {icon("camera", g.viewTop ? "Desk view" : "Overhead view", () =>
              g.camera(),
            )}
            {icon("pause", g.mode === "Online" ? "Match menu" : "Pause", () =>
              g.open("pause"),
            )}
          </nav>
          <div className="lensbar glass">
            <button aria-pressed={g.orbiting} onClick={() => g.orbit()}>
              <Icon id={g.orbiting ? "aim" : "compass"} />
              {g.orbiting ? "Aim" : "Orbit"}
            </button>
            <button onClick={() => g.flight()}>Fly</button>
            <button
              title="Reset camera"
              aria-label="Reset camera"
              onClick={() => g.resetCamera()}
            >
              ↺
            </button>
            <Fullscreen />
          </div>
          <div className="scores" aria-live="polite">
            <div>
              {[0, 1].map((i) => (
                <div key={i} className={s.turn === i ? "current" : ""}>
                  <span style={{ backgroundColor: colors[s.kits[i].color] }}>
                    {names[i]}
                  </span>
                  <strong>{s.score[i]}</strong>
                </div>
              ))}
            </div>
            <small>
              {g.mode === "Practice"
                ? "Practice"
                : "Round " + s.round + " · First to 3"}
            </small>
          </div>
          {g.mode === "Online" && !g.ready ? (
            <div className="notice">{g.status}</div>
          ) : s.phase === "round" || s.phase === "finished" ? (
            <div className="shade">
              <div className="glass modal">
                <h2>{title}</h2>
                {g.voted ? (
                  <p>Waiting for opponent…</p>
                ) : (
                  primary(s.phase === "round" ? "Next round" : "Rematch", () =>
                    g.next(),
                  )
                )}
                {s.phase === "finished" && (
                  <button onClick={() => g.open("explore")}>
                    {g.mode === "Online"
                      ? "Leave and explore"
                      : "Explore classroom"}
                  </button>
                )}
                <button onClick={() => g.open("home")}>Main menu</button>
              </div>
            </div>
          ) : (
            <div className="bottom">
              <div className="status">
                {g.orbiting
                  ? "Drag to orbit · Pinch or scroll to zoom"
                  : s.phase === "moving"
                    ? "In motion"
                    : own
                      ? g.mode === "Local"
                        ? names[s.turn] + " to flick"
                        : "Your turn"
                      : g.bot()
                        ? "CPU is aiming"
                        : names[s.turn] + " to flick"}
              </div>
              {g.orbiting && (
                <>
                  <div className="choices angles">
                    <button
                      onClick={() => g.stage.orbit(Math.PI / 0.007, 0, 1)}
                    >
                      Swap sides
                    </button>
                    <button
                      disabled={s.phase !== "aim"}
                      onClick={() => g.stage.focusPen(s.poses[s.turn].p)}
                    >
                      Focus pen
                    </button>
                  </div>
                  {primary("Return to aim", () => g.orbit())}
                </>
              )}
              {own && (
                <div className="hud glass">
                  {g.mode === "Arcade" && (
                    <button
                      disabled={!s.boosts[s.turn]}
                      aria-pressed={g.boost}
                      onClick={() => {
                        g.boost = !g.boost;
                        g.changed();
                      }}
                    >
                      <Icon id="bolt" />
                      {s.boosts[s.turn] ? "Boost" : "Used"}
                    </button>
                  )}
                  <label className="aim">
                    <Icon id="aim" />
                    <select
                      aria-label="Strike position"
                      value={
                        Math.abs(g.shot.strike) < 0.2
                          ? 0
                          : g.shot.strike < 0
                            ? -1
                            : 1
                      }
                      onChange={(e) => {
                        g.shot.strike = Number(e.target.value) * 0.8;
                        g.changed();
                      }}
                    >
                      <option value="-1">Back</option>
                      <option value="0">Center</option>
                      <option value="1">Tip</option>
                    </select>
                  </label>
                  <label className="power">
                    Power <b>{Math.round(g.shot.power * 100)}%</b>
                    <input
                      type="range"
                      aria-label="Power"
                      min="5"
                      max="100"
                      value={Math.round(g.shot.power * 100)}
                      onChange={(e) => {
                        g.shot.power = +e.target.value / 100;
                        g.changed();
                      }}
                    />
                  </label>
                  <button className="primary" onClick={() => g.flick()}>
                    Flick
                  </button>
                </div>
              )}
              {own && s.serial === 0 && (
                <div className="hint">
                  Pull back and release to flick, or tap to aim.
                </div>
              )}
            </div>
          )}
        </>
      )}
      {["settings", "online", "help", "pause"].includes(panel) && (
        <section className="shade">
          <div className="glass modal">
            <div className="row">
              {icon("back", "Back", close)}
              <h2>
                {
                  {
                    settings: "Settings",
                    online: "Play online",
                    help: "How to play",
                    pause: g.mode === "Online" ? "Match menu" : "Paused",
                  }[panel as "settings"]
                }
              </h2>
            </div>
            {panel === "settings" && (
              <>
                {(["sensitivity", "speed", "height"] as const).map((key) => (
                  <label key={key} className="row">
                    <span>
                      {
                        {
                          sensitivity: "Look sensitivity",
                          speed: "Move speed",
                          height: "Eye height",
                        }[key]
                      }{" "}
                      <small>
                        {key === "height"
                          ? Math.round(p.height * 10) + " cm"
                          : p[key].toFixed(1) + "×"}
                      </small>
                    </span>
                    <input
                      type="range"
                      aria-label={key}
                      min={key === "height" ? 13 : 0.4}
                      max={key === "height" ? 19 : 2.5}
                      step=".1"
                      value={p[key]}
                      onChange={(e) => g.set({ [key]: +e.target.value })}
                    />
                  </label>
                ))}
                <label>Graphics</label>
                <Options
                  items={["Low", "Medium", "High", "Ultra"]}
                  active={p.quality}
                  on={(quality) => g.set({ quality })}
                />
                <label className="row">
                  Reduced motion
                  <input
                    type="checkbox"
                    checked={p.reduce}
                    onChange={(e) => g.set({ reduce: e.target.checked })}
                  />
                </label>
                <label className="row">
                  Mute
                  <input
                    type="checkbox"
                    checked={p.mute}
                    onChange={(e) => g.set({ mute: e.target.checked })}
                  />
                </label>
                <label className="row">
                  Volume
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={p.volume}
                    onChange={(e) => g.set({ volume: +e.target.value })}
                  />
                </label>
              </>
            )}
            {panel === "pause" && (
              <>
                {g.mode === "Online" && (
                  <p>Online play continues while this menu is open.</p>
                )}
                {primary("Resume", close)}
                {g.mode !== "Online" && (
                  <button onClick={() => g.start(g.mode)}>Restart match</button>
                )}
                <button onClick={() => g.open("settings")}>Settings</button>
                <button onClick={() => g.open("help")}>How to play</button>
                <button onClick={() => g.open("home")}>
                  {g.mode === "Online" ? "Leave room" : "Main menu"}
                </button>
              </>
            )}
            {panel === "help" && (
              <>
                <p>
                  Knock the other pen off the desk. First to three points wins.
                  Both fall? Replay the round.
                </p>
                <p>
                  Pull back from your pen and release. A longer pull adds power.
                  Grab near either end to spin it.
                </p>
                <p>
                  Or tap a target, choose a strike point, set power and press
                  Flick. Use the camera for a top view.
                </p>
                <p>
                  Arcade gives each player one boost per round. Practice lets
                  you take every turn.
                </p>
                <p>
                  Choose Orbit or right-drag to circle the desk. Scroll or pinch
                  to zoom. Choose Aim to shoot. Fly lets you watch a live match.
                  Return with Match.
                </p>
                <p>
                  In Explore classroom, use WASD or the left stick. Drag to
                  look, or click for mouse control. Press E near a seat. Use F
                  to fly and R to reset.
                </p>
                <small>
                  Arrow keys aim and adjust power · Space flicks · C changes
                  view · Esc opens the menu
                </small>
              </>
            )}
            {panel === "online" && (
              <>
                {g.code ? (
                  <>
                    <small>Share this room code</small>
                    <h2 className="code">{g.code}</h2>
                    <button
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(g.code);
                          copy(true);
                        } catch {
                          copy(false);
                        }
                      }}
                    >
                      {copied ? "Copied" : "Copy code"}
                    </button>
                  </>
                ) : (
                  <>
                    {nameField(0)}
                    {primary("Create room", () => g.connect())}
                    <input
                      aria-label="Room code"
                      placeholder="Enter room code"
                      maxLength={6}
                      value={code}
                      onChange={(e) =>
                        setCode(e.target.value.toUpperCase().trim())
                      }
                    />
                    <button
                      disabled={code.length !== 6}
                      onClick={() => g.connect(code)}
                    >
                      Join room
                    </button>
                  </>
                )}
                <small role="status">{g.status}</small>
              </>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
const app = document.querySelector("#app")!;
const canvas = document.createElement("canvas");
document.body.prepend(canvas);
canvas.setAttribute("aria-label", "Pen Fight 3D classroom");
app.innerHTML =
  '<div class="loading"><div class="brand">Pen Fight <b>3D</b></div>Opening the classroom…</div>';
async function start() {
  if (
    !canvas.getContext("webgl2", {
      antialias: true,
      powerPreference: "high-performance",
    })
  )
    throw Error(
      "This game requires WebGL 2. Enable hardware acceleration or try another browser.",
    );
  const [art] = await Promise.all([loadArt(), boot]);
  const pref = preferences(),
    stage = new Stage(canvas, art, pref);
  const g = new Session(stage, pref);
  createRoot(app).render(<App g={g} />);
  canvas.id = "ready";
  canvas.addEventListener("webglcontextlost", () => location.reload());
  addEventListener("pagehide", (e) => {
    if (!e.persisted) g.dispose();
  });
}
start().catch((e) => {
  console.error(e);
  app.innerHTML =
    '<div class="loading"><div class="brand">Pen Fight <b>3D</b></div><p></p><button onclick="location.reload()">Retry</button></div>';
  app.querySelector(".loading")!.classList.add("failed");
  app.querySelector("p")!.textContent = e.message;
});
