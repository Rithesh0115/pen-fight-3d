import assert from "node:assert/strict";

export async function navigation({ browser, load, click, screen, frames }) {
  if (process.env.NAV !== "mobile") {
    const p = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      reducedMotion: "reduce",
    });
    await load(p);
    await click(p, "Explore classroom");
    await screen(p, "walk");
    await p.keyboard.down("w");
    await p.getByText("Sit at match desk", { exact: false }).waitFor();
    await p.keyboard.up("w");
    await p.keyboard.press("e");
    await screen(p, "seated");
    await p.keyboard.press("e");
    await p.getByText("Sit at match desk", { exact: false }).waitFor();
    await click(p, "Fly");
    await p.keyboard.down("e");
    await frames(p);
    await p.keyboard.up("e");
    await p.keyboard.down("a");
    await frames(p);
    await p.keyboard.up("a");
    await screen(p, "flight");
    await click(p, "Reset camera");
    await click(p, "Walk");
    await p.keyboard.down("w");
    await p.getByText("Sit at match desk", { exact: false }).waitFor();
    await p.keyboard.up("w");
    await p.keyboard.press("e");
    await click(p, "Start match");
    await p.getByText("Your turn").waitFor();
    const before = await p.screenshot();
    await p.keyboard.down("d");
    await frames(p);
    await p.keyboard.up("d");
    await p.keyboard.press("e");
    await p.keyboard.press("w");
    await frames(p);
    assert.notDeepEqual(await p.screenshot(), before);
    await p.getByText("Your turn").waitFor();
    assert.equal(
      await p.getByRole("button", { name: "Flick", exact: true }).count(),
      1,
    );
    await p.mouse.move(420, 310);
    await p.mouse.down({ button: "right" });
    await p.mouse.move(830, 348, { steps: 2 });
    await p.mouse.up({ button: "right" });
    await p.mouse.wheel(0, 82);
    await screen(p, "live-match-camera");
    await click(p, "Move view");
    await p.mouse.move(510, 355);
    await p.mouse.down();
    await p.mouse.move(580, 382);
    await p.mouse.up();
    await p.getByText("Your turn").waitFor();
    await click(p, "Focus pen");
    await click(p, "Swap sides");
    await click(p, "Raise camera");
    await screen(p, "live-camera-panel");
    await click(p, "Close camera controls");
    await p.getByText("Your turn").waitFor();
    assert.equal(
      await p.getByRole("button", { name: "Flick", exact: true }).count(),
      1,
    );
    await click(p, "Fly");
    await p.keyboard.press("Space");
    assert.equal(await p.getByRole("button", { name: "Flick" }).count(), 0);
    await p.keyboard.press("Escape");
    await p.getByText("Your turn").waitFor();
    await p.keyboard.press("a");
    await p.keyboard.press("e");
    await frames(p);
    await click(p, "Flick");
    await p.getByText(/In motion|CPU is aiming|scores|Draw/).waitFor();
    await click(p, "Pause");
    await click(p, "Main menu");
    if (process.env.BENCH) {
      await p.setViewportSize({ width: 844, height: 390 });
      await click(p, "Explore classroom");
      await frames(p);
      const result = await p.evaluate(async () => {
        const gl = document.querySelector("canvas").getContext("webgl2");
        window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyS" }));
        const start = performance.now();
        for (let i = 0; i < 10; i++)
          await new Promise((r) => requestAnimationFrame(r));
        window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyS" }));
        gl.finish();
        return 10000 / (performance.now() - start);
      });
      console.log("10 walking frames at 844 x 390", result);
    }
    console.log("PASS · walk, sit, stand, spectator, orbit and return to play");
    return;
  }
  const q = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  await load(q);
  const cdp = await q.context().newCDPSession(q);
  const touch = (type, ...points) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: points.map(([x, y], id) => ({ id, x, y })),
    });
  await click(q, "Explore classroom");
  await screen(q, "walk-mobile");
  const box = await q
    .getByRole("button", { name: "Move joystick" })
    .boundingBox();
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await touch("touchStart", [x, y]);
  await touch("touchMove", [x, y - 34]);
  await q.getByText("Sit at match desk", { exact: false }).waitFor();
  await touch("touchEnd");
  await click(q, "Fly");
  await q.setViewportSize({ width: 844, height: 390 });
  await touch("touchStart", [515, 250]);
  await touch("touchMove", [672, 185]);
  await touch("touchEnd");
  await screen(q, "flight-mobile");
  await q.getByText("← Menu", { exact: true }).click();
  await click(q, "Local duel");
  await frames(q);
  await touch("touchStart", [312, 220]);
  await touch("touchStart", [312, 220], [451, 220]);
  await touch("touchMove", [280, 211], [530, 260]);
  await touch("touchEnd");
  await frames(q);
  await q.getByText("Blue to flick").waitFor();
  await click(q, "Move view");
  await touch("touchStart", [293, 188]);
  await touch("touchMove", [360, 194]);
  await touch("touchEnd");
  await q.getByText("Blue to flick").waitFor();
  await click(q, "Orbit left");
  await click(q, "Raise camera");
  await screen(q, "live-camera-mobile");
  await click(q, "Close camera controls");
  await frames(q);
  await q.getByText("Blue to flick").waitFor();
  await touch("touchStart", [405, 217]);
  await touch("touchMove", [426, 230]);
  await touch("touchEnd");
  await q.getByText(/Red to flick|scores|Draw/).waitFor();
  await q.close();
  console.log("PASS · joystick, swipe, pinch cancellation and rotated shot");
}
