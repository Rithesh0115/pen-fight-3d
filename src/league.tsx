import React, { useState, useEffect } from "react";
import { ladder, missions } from "./game/league";
import { colors } from "./game/spec";
import type { Session } from "./session";

type Props = { g: Session };
export function League({ g }: Props) {
  const [tab, select] = useState(
    g.mode === "Challenge" ? 1 : g.mode === "Royale" ? 2 : 0,
  );
  const pref = g.pref;
  return (
    <>
      <div className="events">
        {["Career", "Challenges", "Battle Royale"].map((name, i) => (
          <button key={name} aria-pressed={i === tab} onClick={() => select(i)}>
            {name}
          </button>
        ))}
      </div>
      {tab === 0 && (
        <>
          <p>
            {pref.career === 4
              ? "School champion! Replay any match."
              : "Win three rounds to advance. Progress saves on this device."}
          </p>
          {ladder.map(({ name, role }, i) => (
            <button
              key={name}
              disabled={i > pref.career}
              className="rung"
              onClick={() => g.start("Career", undefined, i)}
            >
              <b>0{i + 1}</b>
              <span>
                {name}
                <small>{role}</small>
              </span>
              <strong>
                {i < pref.career
                  ? "Won"
                  : i > pref.career
                    ? "Locked"
                    : "Play →"}
              </strong>
            </button>
          ))}
        </>
      )}
      {tab === 1 && (
        <>
          <p>
            One flick per challenge. Use the supplied pens to earn all four
            badges.
          </p>
          {missions.map(({ name, goal }, i) => (
            <button
              key={name}
              className="rung"
              onClick={() => g.start("Challenge", undefined, i)}
            >
              <b>0{i + 1}</b>
              <span>
                {name}
                <small>{goal}</small>
              </span>
              <strong>{pref.badges & (1 << i) ? "✓" : "→"}</strong>
            </button>
          ))}
        </>
      )}
      {tab === 2 && (
        <>
          <p>
            Last pen on the desk wins. Play against computer rivals. If you
            fall, watch the rest or restart from Pause.
          </p>
          {[4, 6, 8].map((n) => (
            <button
              key={n}
              className="rung"
              onClick={() => g.start("Royale", undefined, n)}
            >
              <b>{n} pens</b>
              <span className="swatches" aria-hidden>
                {colors.slice(0, n).map((c) => (
                  <i key={c} style={{ background: c }} />
                ))}
              </span>
              →
            </button>
          ))}
        </>
      )}
    </>
  );
}
type Board = {
  temporary: boolean;
  leaders: { id: number; rating: number; wins: number; losses: number }[];
};
export function Ranked({ g }: Props) {
  const [board, set] = useState<Board>();
  const [err, error] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    fetch("/leaderboard", { signal: c.signal })
      .then((r) => r.json())
      .then(set)
      .catch(() => {
        if (!c.signal.aborted) error(true);
      });
    return () => c.abort();
  }, [g.ranked]);
  return (
    <>
      {g.ranked ? (
        <>
          <b>{g.pilot}</b>
          <button
            onClick={() => {
              g.leave();
              g.changed();
            }}
          >
            Cancel search
          </button>
        </>
      ) : (
        <>
          <p>
            First to three wins. Leaving during play or taking over 90 seconds
            to shoot forfeits the match. Reconnect within 45 seconds if you lose
            signal.
          </p>
          <button className="primary" onClick={() => g.connect("", true)}>
            Find opponent →
          </button>
        </>
      )}
      {g.status && (
        <strong className="rank-message" role="status">
          {g.status}
        </strong>
      )}
      <div className="rank-row">
        <b>Top 10</b>
        <small>Wins / losses</small>
        <b>Elo</b>
      </div>
      {board ? (
        <>
          {board.leaders.map(({ id, rating, wins, losses }, i) => (
            <div className="rank-row" key={id}>
              <span>
                {i + 1}. Player #{id}
              </span>
              <span>
                {wins} / {losses}
              </span>
              <b>{rating}</b>
            </div>
          ))}
          {!board.leaders.length && (
            <small>Play the first ranked match to open the board.</small>
          )}
          <small>
            Your ID is saved in this browser.{" "}
            {board.temporary
              ? "Ratings reset on server restart."
              : "Ratings are stored in the server database."}
          </small>
        </>
      ) : (
        <small>
          {err ? "Leaderboard unavailable" : "Loading leaderboard…"}
        </small>
      )}
    </>
  );
}
export function Precision({ g }: Props) {
  const angle = g.shot.angle;
  const degrees =
    (Math.atan2(Math.sin(angle), Math.cos(angle)) * 180) / Math.PI;
  const values = [degrees, 100 * g.shot.strike, 100 * (g.shot.spin ?? 0)];
  return (
    <section className="glass fine">
      <div>
        <b>Fine aim</b>
        <button
          aria-label="Close precision"
          onClick={() => g.togglePrecision()}
        >
          ×
        </button>
      </div>
      {(["angle", "strike", "spin"] as const).map((k, i) => (
        <label key={k}>
          {["Angle", "Contact", "Spin"][i]}{" "}
          <b>
            {Number(values[i].toFixed(1))}
            {i ? "%" : "°"}
          </b>
          <input
            aria-label={["Aim angle", "Contact point", "Side spin"][i]}
            type="range"
            min={i ? -100 : -180}
            max={i ? 100 : 180}
            step={i ? 1 : 0.1}
            value={values[i]}
            onChange={(e) => {
              g.shot[k] = Number(e.target.value) * (i ? 0.01 : Math.PI / 180);
              g.changed();
            }}
          />
        </label>
      ))}
      <button
        onClick={() => {
          g.aim();
          g.changed();
        }}
      >
        Reset aim
      </button>
    </section>
  );
}
export function Royale({ g }: Props) {
  const s = g.state,
    names = g.names(),
    alive = s.poses.map((p) => p.p.y >= -0.44);
  return (
    <div className="survival glass" aria-live="polite">
      <div className="swatches">
        {s.kits.map((k, i) => (
          <i
            title={names[i]}
            key={i}
            style={{
              background: colors[k.color],
              opacity: alive[i] ? 1 : 0.16,
              outline: i === s.turn ? "2px solid white" : "none",
            }}
          />
        ))}
      </div>
      {names[s.turn]} · {alive.filter(Boolean).length} left{" "}
      {!alive[0] ? "· Spectating" : ""}
    </div>
  );
}
