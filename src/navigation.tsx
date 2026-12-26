import { useRef, type PointerEvent } from "react";
import type { Session } from "./session";

export function Fullscreen() {
  if (!document.fullscreenEnabled) return null;
  return (
    <button
      className="icon"
      aria-label="Toggle fullscreen"
      title="Toggle fullscreen"
      onClick={() => {
        const task = document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen();
        task.catch(() => {});
      }}
    >
      <svg
        width="22"
        height="22"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        viewBox="0 0 24 24"
      >
        <path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6" />
      </svg>
    </button>
  );
}
function TouchPad({ g }: { g: Session }) {
  const t = g.travel;
  const owner = useRef<number | null>(null);
  const knob = useRef<HTMLSpanElement>(null);
  const move = (ev: PointerEvent<HTMLButtonElement>) => {
    if (owner.current !== ev.pointerId) return;
    const r = ev.currentTarget.getBoundingClientRect();
    t.stick
      .set(
        (ev.clientX - r.left - r.width / 2) / (r.width * 0.33),
        (ev.clientY - r.top - r.height / 2) / (r.height * 0.33),
      )
      .clampLength(0, 1);
    if (knob.current)
      knob.current.style.transform =
        "translate(" +
        t.stick.x * r.width * 0.33 +
        "px," +
        t.stick.y * r.height * 0.33 +
        "px)";
  };
  const end = (ev: PointerEvent<HTMLButtonElement>) => {
    if (owner.current !== ev.pointerId) return;
    owner.current = null;
    t.stick.set(0, 0);
    if (knob.current) knob.current.style.transform = "";
  };
  const hold = (label: string, set: (b: boolean) => void) => (
    <button
      key={label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        set(true);
      }}
      onLostPointerCapture={() => set(false)}
      onPointerCancel={() => set(false)}
      onPointerUp={() => set(false)}
    >
      {label}
    </button>
  );
  return (
    <div className="touchpad">
      <button
        aria-label="Move joystick"
        className="stick"
        onPointerDown={(ev) => {
          if (owner.current !== null) return;
          owner.current = ev.pointerId;
          ev.currentTarget.setPointerCapture(ev.pointerId);
          move(ev);
        }}
        onPointerMove={move}
        onPointerCancel={end}
        onPointerUp={end}
        onLostPointerCapture={end}
      >
        <span ref={knob} />
      </button>
      <div className="motion">
        {hold("Sprint", (b) => (t.boost = b))}
        {t.mode === "fly" ? (
          <>
            {hold("Up", (b) => (t.lift = b ? 1 : 0))}
            {hold("Down", (b) => (t.lift = b ? -1 : 0))}
          </>
        ) : (
          <>
            <button onPointerDown={() => t.jump()}>Jump</button>
            {hold("Crouch", (b) => (t.squat = b))}
          </>
        )}
      </div>
    </div>
  );
}

export function Navigation({ g }: { g: Session }) {
  const t = g.travel,
    seated = t.mode === "seated",
    fly = t.mode === "fly";
  const exit = () => (g.spectating ? g.returnToDesk() : g.open("home"));
  return (
    <section className="travel">
      <header>
        <button className="leaveview" onClick={exit}>
          ← {g.spectating ? "Match" : "Menu"}
        </button>
        <div className="choices">
          <button aria-pressed={!fly} onClick={() => fly && g.flight()}>
            {seated ? "Seated" : "Walk"}
          </button>
          <button aria-pressed={fly} onClick={() => !fly && g.flight()}>
            Fly
          </button>
        </div>
      </header>
      <nav>
        <button
          className="icon"
          title="Reset camera"
          aria-label="Reset camera"
          onClick={() => g.resetCamera()}
        >
          ↺
        </button>
        <Fullscreen />
      </nav>
      <div className="reticle" />
      {!seated && <TouchPad key={t.mode} g={g} />}
      <div className="prompt">
        {seated && t.seat?.hero && (
          <button
            className="primary"
            onClick={() => (g.spectating ? g.returnToDesk() : g.start("Solo"))}
          >
            {g.spectating ? "Resume match" : "Start match"}
          </button>
        )}
        {(seated || (!fly && g.near)) && (
          <button className="take-seat" onClick={() => g.interact()}>
            <kbd>E</kbd>
            {seated
              ? "Stand up"
              : g.near?.hero
                ? "Sit at match desk"
                : "Sit down"}
          </button>
        )}
        {!seated && !fly && !g.near && !g.spectating && (
          <span className="objective">Walk to the desk with two pens</span>
        )}
        <div className="keys">
          {!seated && (
            <>
              WASD move · Shift sprint ·{" "}
              {fly ? "E / Q rise and descend" : "Space jump · C crouch"}
              <br />
            </>
          )}
          {g.locked ? "Esc release mouse" : "Click or drag to look"} · Scroll to
          zoom · F {fly ? "walk" : "fly"}
        </div>
        <div className="swipe">Swipe to look · Pinch to zoom</div>
      </div>
    </section>
  );
}
