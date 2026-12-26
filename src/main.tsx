import { League, Ranked, Precision, Royale } from "./league";
import { missions, ladder } from "./game/league";
import { Navigation, Fullscreen } from "./navigation";
import React, { useReducer, useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Cup } from "./game/highlights";
import { abilities, boot } from "./game/duel";
import { Session, preferences } from "./session";
import { Stage } from "./world/stage";
import { loadArt, rooms, lights } from "./world/surfaces";
import { pens, colors } from "./game/spec";
import "./style.css";

const paths = {
  cup: "M6 3h12v5a6 6 0 0 1-12 0z M6 5H2q0 7 5 7M18 5h4q0 7-5 7M12 14v6m-5 1h10",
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
  const [entrants, setEntrants] = useState(["Blue", "Red", "Mint", "Gold"]);
  const roster = entrants.map((n) => n.trim());
  const valid =
    roster.every(Boolean) &&
    new Set(roster.map((n) => n.toLowerCase())).size === 4;
  const own = g.canPlay();
  const finishedCup = g.cup && s.phase === "finished";
  const broken = g.lastShot?.broken.filter((t) => t !== Infinity).length ?? 0;
  const replayButton = g.canReplay && (
    <button onClick={() => g.showReplay()}>Replay</button>
  );
  const title =
    g.mode === "Challenge"
      ? s.winner === 0
        ? "Badge earned"
        : "Try another angle"
      : s.winner < 0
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
            <div className="more-modes">
              <button
                className="explore league-entry"
                onClick={() => g.open("league")}
              >
                <Icon id="cup" />
                Classroom League
              </button>
              <button
                className="explore league-entry"
                onClick={() => g.open("ranked")}
              >
                <Icon id="globe" />
                Ranked
              </button>
              <button className="explore" onClick={() => g.open("explore")}>
                <Icon id="compass" /> Explore classroom
              </button>
              <button className="explore" onClick={() => g.open("tournament")}>
                <Icon id="cup" /> Tournament
              </button>
            </div>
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
                      [
                        "Blue",
                        "Red",
                        "Teal",
                        "Purple",
                        "Orange",
                        "Black",
                        "Pink",
                        "Cyan",
                      ][i]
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
      {g.replay && (
        <section className="replay-ui">
          <div className="glass">
            <strong>{g.replay.cinema ? "Knockout" : "Replay"} · 0.35×</strong>
            <button onClick={() => g.endReplay()}>
              {g.replay.cinema ? "Skip" : "Return to match"}
            </button>
          </div>
        </section>
      )}
      {match && panel === "play" && !g.replay && !g.spectating && (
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
          {s.phase === "aim" && !g.windup && (
            <div className="shot-tools">
              {own && (
                <button
                  aria-pressed={g.precision}
                  onClick={() => g.togglePrecision()}
                >
                  Precision
                </button>
              )}
              {g.mode === "Practice" && (
                <button
                  aria-pressed={g.prediction}
                  onClick={() => {
                    g.prediction = !g.prediction;
                    g.changed();
                  }}
                >
                  Paths {g.prediction ? "on" : "off"}
                </button>
              )}
              {g.mode === "Arcade" && (
                <button onClick={() => g.open("upgrades")}>Upgrades</button>
              )}
              {replayButton}
            </div>
          )}
          {own && g.precision && <Precision g={g} />}
          <div className="lensbar glass">
            <button
              aria-pressed={g.cameraPanel}
              onClick={() => g.orbit()}
              title="Show camera controls (O)"
            >
              <Icon id="compass" />
              Move view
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
          {g.cameraPanel && g.cameraActive() && (
            <div className="match-camera glass">
              <div className="camera-guide">
                <strong>Drag to rotate</strong>
                <button
                  aria-label="Close camera controls"
                  onClick={() => g.orbit()}
                >
                  ×
                </button>
              </div>
              <small>Hold the buttons or use WASD + Q/E</small>
              <div className="camera-pad">
                {[
                  ["KeyA", "←", "Orbit left"],
                  ["KeyW", "＋", "Move closer"],
                  ["KeyD", "→", "Orbit right"],
                  ["KeyQ", "↓", "Lower camera"],
                  ["KeyS", "−", "Move farther"],
                  ["KeyE", "↑", "Raise camera"],
                ].map(([key, symbol, name]) => (
                  <button
                    key={key}
                    aria-label={name}
                    title={name}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      g.pressCamera(key);
                    }}
                    onPointerUp={() => g.releaseCamera(key)}
                    onPointerCancel={() => g.releaseCamera(key)}
                    onLostPointerCapture={() => g.releaseCamera(key)}
                    onClick={(e) => {
                      if (e.detail === 0) {
                        g.pressCamera(key);
                        g.releaseCamera(key);
                      }
                    }}
                  >
                    <b>{symbol}</b>
                    <small>{key.slice(-1)}</small>
                  </button>
                ))}
              </div>
              <div className="camera-presets">
                <button
                  disabled={s.phase !== "aim"}
                  onClick={() => g.seatView()}
                >
                  First person
                </button>
                <button
                  onClick={() => {
                    g.stage.orbit(Math.PI / 0.007, 0, 1);
                    g.changed();
                  }}
                >
                  Swap sides
                </button>
                <button
                  disabled={s.phase !== "aim"}
                  onClick={() => {
                    g.stage.focusPen(s.poses[s.turn].p);
                    g.changed();
                  }}
                >
                  Focus pen
                </button>
              </div>
              <small>Close to drag your pen from this angle.</small>
            </div>
          )}
          {g.mode === "Royale" ? (
            <Royale g={g} />
          ) : (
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
                {g.mode === "Challenge"
                  ? missions[g.event].name
                  : g.mode === "Career"
                    ? ladder[g.event].role + " · First to 3"
                    : g.ranked
                      ? "Ranked · First to 3"
                      : g.mode === "Practice"
                        ? "Practice · Chalk " + broken + "/3"
                        : (g.cup?.label ?? "Round " + s.round) +
                          " · First to 3"}
              </small>
            </div>
          )}
          {g.mode === "Online" && !g.ready ? (
            <div className="notice">{g.status}</div>
          ) : s.phase === "round" || s.phase === "finished" ? (
            <div className="shade">
              <div className="glass modal">
                <h2>
                  {finishedCup && g.cup?.winners.length === 2
                    ? names[s.winner] + " wins the tournament"
                    : title}
                </h2>
                {g.cup && (
                  <p>
                    {g.cup.label} · {names.join(" vs ")} · {s.score.join(" – ")}
                  </p>
                )}
                {g.mode === "Arcade" && (
                  <p>
                    {p.points} Arcade {p.points === 1 ? "point" : "points"}{" "}
                    earned · {abilities[g.ability].name} equipped
                  </p>
                )}
                {g.mode === "Practice" && <p>Chalk targets · {broken}/3</p>}
                {replayButton}
                {g.mode === "Challenge" && <p>{missions[g.event].goal}</p>}
                {g.ranked && s.phase === "finished" ? (
                  <>
                    <strong>{g.rating}</strong>
                    <button
                      onClick={() => {
                        g.leave();
                        g.open("ranked");
                      }}
                    >
                      Leaderboard
                    </button>
                  </>
                ) : g.voted ? (
                  <p>Waiting for opponent…</p>
                ) : (
                  primary(
                    s.phase === "round"
                      ? "Next round"
                      : finishedCup
                        ? ["Next semifinal", "Start final", "New tournament"][
                            g.cup!.winners.length
                          ]
                        : g.mode === "Challenge" || g.mode === "Career"
                          ? s.winner !== 0
                            ? "Retry"
                            : g.event === 3
                              ? "Back to league"
                              : g.mode === "Challenge"
                                ? "Next challenge"
                                : "Continue career"
                          : "Rematch",
                    () => g.next(),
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
                {s.phase === "moving" || g.windup
                  ? "In motion"
                  : g.mode === "Challenge"
                    ? missions[g.event].goal
                    : own
                      ? g.mode === "Local"
                        ? names[s.turn] + " to flick"
                        : "Your turn"
                      : g.bot()
                        ? "CPU is aiming"
                        : names[s.turn] + " to flick"}
              </div>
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
                      {s.boosts[s.turn] ? abilities[g.ability].name : "Used"}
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
              <div className="match-camera-hint">
                {g.cameraPanel ? (
                  "Drag to rotate · Close Move view to aim"
                ) : (
                  <>
                    <span className="desktop-camera-hint">
                      WASD move · Q/E height · Right-drag orbit · Scroll zoom
                    </span>
                    <span className="touch-camera-hint">
                      Two fingers rotate / zoom · Move view for camera buttons
                    </span>
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
      {[
        "settings",
        "league",
        "ranked",
        "online",
        "help",
        "pause",
        "tournament",
        "upgrades",
      ].includes(panel) && (
        <section className="shade">
          <div className="glass modal">
            <div className="row">
              {icon("back", "Back", close)}
              <h2>
                {
                  {
                    league: "Classroom League",
                    ranked: "Ranked duel",
                    tournament: "Tournament",
                    upgrades: "Arcade upgrades",
                    settings: "Settings",
                    online: "Play online",
                    help: "How to play",
                    pause: g.mode === "Online" ? "Match menu" : "Paused",
                  }[panel as "settings"]
                }
              </h2>
            </div>
            {panel === "league" && <League g={g} />}
            {panel === "ranked" && <Ranked g={g} />}
            {panel === "tournament" && (
              <>
                <p>
                  Four players share one screen. Win three rounds to advance.
                  The two winners meet in the final.
                </p>
                {[0, 1].map((i) => (
                  <div key={i} className="bracket">
                    <small>Semifinal {i + 1}</small>
                    <div className="row">
                      {[i * 2, i * 2 + 1].map((j) => (
                        <React.Fragment key={j}>
                          {j % 2 === 1 && <b>vs</b>}
                          <input
                            aria-label={"Entrant " + (j + 1)}
                            value={entrants[j]}
                            maxLength={14}
                            onChange={(e) =>
                              setEntrants(
                                entrants.map((n, k) =>
                                  k === j ? e.target.value : n,
                                ),
                              )
                            }
                          />
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                ))}
                {!valid && <small>Enter four different names.</small>}
                <button
                  className="primary"
                  disabled={!valid}
                  onClick={() => g.start("Local", new Cup(roster))}
                >
                  Start tournament <Icon id="arrow" />
                </button>
              </>
            )}
            {panel === "upgrades" && (
              <>
                <p>
                  {p.points} points · Earn a point each time you score in
                  Arcade. Activate your equipped ability once per round.
                </p>
                {abilities.map(({ name, cost, description }, i) => (
                  <button
                    className="ability"
                    key={name}
                    aria-pressed={g.ability === i}
                    disabled={p.points < cost}
                    onClick={() => {
                      g.boost = false;
                      g.set({ ability: i });
                    }}
                  >
                    <span>
                      <b>{name}</b>
                      <small>{description}</small>
                    </span>
                    {p.points < cost
                      ? "Unlock at " + cost
                      : g.ability === i
                        ? "Equipped"
                        : "Equip"}
                  </button>
                ))}
                {primary("Return to match", close)}
              </>
            )}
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
                  Knockout camera
                  <input
                    type="checkbox"
                    disabled={p.reduce}
                    checked={!p.reduce && p.cinema}
                    onChange={(e) => g.set({ cinema: e.target.checked })}
                  />
                </label>
                <label className="row">
                  Flick animation
                  <input
                    type="checkbox"
                    disabled={p.reduce}
                    checked={!p.reduce && p.showHand}
                    onChange={(e) => g.set({ showHand: e.target.checked })}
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
                  <button onClick={() => g.start(g.mode, g.cup, g.event)}>
                    Restart match
                  </button>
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
                  Score in Arcade to unlock Turbo and Brake. In Practice, break
                  the chalk targets and preview both paths. Use Replay after a
                  local shot to see it in slow motion.
                </p>
                <p>
                  Use WASD and Q/E to move, or right-drag to circle the desk.
                  Scroll or pinch to zoom. Aim and flick from any angle. Fly
                  lets you watch a live match. Return with Match.
                </p>
                <p>
                  In Explore classroom, use WASD or the left stick. Drag to
                  look, or click for mouse control. Press E near a seat. Use F
                  to fly and R to reset.
                </p>
                <small>
                  Arrow keys aim and adjust power · Space flicks · C changes
                  view · V looks down your shot · P adjusts contact and spin ·
                  Esc opens the menu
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
