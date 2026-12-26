// Measure serially, with no other Chromium suites active on the machine.
// This also runs against V4 when copied alongside that build's browser runner.
export async function benchmark({ browser, load, click, frames, screen }) {
  const p = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    reducedMotion: "reduce",
  });
  await load(p);
  await click(p, "Local duel");
  await frames(p);
  const sample = (kind, count) =>
    p.evaluate(
      async ({ kind, count }) => {
        const canvas = document.querySelector("canvas");
        const gl = canvas.getContext("webgl2");
        const next = () =>
          new Promise((resolve) => requestAnimationFrame(resolve));
        gl.finish();
        const sum = performance.now();
        for (let i = 0; i < count; i++) {
          if (kind === "orbit") {
            canvas.dispatchEvent(
              new PointerEvent("pointermove", {
                pointerId: 1,
                pointerType: "mouse",
                buttons: 2,
                clientX: 370 + 12 * i,
                clientY: 230,
              }),
            );
          } else
            window.dispatchEvent(
              new KeyboardEvent("keydown", {
                key: i % 2 ? "ArrowLeft" : "ArrowRight",
              }),
            );
          await next();
        }
        gl.finish();
        return Math.round((100000 * count) / (performance.now() - sum)) / 100;
      },
      { kind, count },
    );
  await sample("aim", 4);
  const aim = await sample("aim", 24);
  await p.setViewportSize({ width: 844, height: 390 });
  await frames(p);
  await p.mouse.move(340, 230);
  await p.mouse.down({ button: "right" });
  await p.mouse.move(354, 230);
  await frames(p);
  const before = await p.screenshot();
  const orbit = await sample("orbit", 10);
  await p.mouse.up({ button: "right" });
  await frames(p);
  if (before.equals(await p.screenshot())) throw Error("Orbit did not move");
  await p.getByText("Blue to flick").waitFor();
  console.log("FPS", { aim, orbit });
  if (await p.getByRole("button", { name: "Move view", exact: true }).count()) {
    await p.setViewportSize({ width: 1280, height: 720 });
    await click(p, "Move view");
    await p.mouse.move(460, 344);
    await p.mouse.down();
    await p.mouse.move(585, 350);
    await p.mouse.up();
    await p.getByText("Blue to flick").waitFor();
    await screen(p, "live-camera-panel");
    await click(p, "Close camera controls");
    await p.mouse.move(660, 415);
    await p.mouse.down();
    await p.mouse.move(643, 425);
    await p.mouse.up();
    await p.getByText("Red to flick").waitFor();
    console.log("PASS · rotate first then release a shot from that angle");
  }
}
