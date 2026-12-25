import { useRef, useState } from "react";
import sample from "../assets/impact.wav";
const clip = new Audio(sample);
export const effects = {
  volume: 0,
  reduce: matchMedia("(prefers-reduced-motion: reduce)").matches,
};
export function clack() {
  if (!effects.volume) return;
  clip.volume = effects.volume / 100;
  clip.currentTime = 0;
  void clip.play().catch(() => {});
}
export function Settings() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [volume, set] = useState(effects.volume),
    [reduced, reduce] = useState(effects.reduce);
  return (
    <>
      <button
        className="settings"
        aria-label="Game settings"
        onClick={() => dialog.current?.showModal()}
      >
        ⚙
      </button>
      <dialog ref={dialog}>
        <h2>Game settings</h2>
        <label>
          Impact volume · {volume}%
          <input
            type="range"
            min="0"
            max="100"
            value={volume}
            onChange={(e) => {
              effects.volume = +e.target.value;
              set(effects.volume);
              clack();
            }}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={reduced}
            onChange={(e) => {
              effects.reduce = e.target.checked;
              reduce(effects.reduce);
            }}
          />{" "}
          Reduce motion
        </label>
        <p>
          Pull back from the centre for a straight shot or from either end for
          spin. In online rooms, use the sliders and Flick.
        </p>
        <button className="fire" onClick={() => dialog.current?.close()}>
          Done
        </button>
      </dialog>
    </>
  );
}
let room: AudioContext | undefined;
export function ambience(active: boolean) {
  if (!active) {
    if (room) void room.close();
    room = undefined;
    return;
  }
  if (room) return;
  const context = (room = new AudioContext()),
    noise = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const fan = context.createBufferSource(),
    filter = context.createBiquadFilter(),
    volume = context.createGain();
  fan.buffer = noise;
  fan.loop = true;
  filter.frequency.value = 430;
  volume.gain.value = 0.058;
  fan.connect(filter).connect(volume).connect(context.destination);
  fan.start();
}
