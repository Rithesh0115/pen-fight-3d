import { classroom } from "./classroom.mjs";
import { benchmark } from "./benchmark.mjs";
import { features } from "./features.mjs";
import { navigation } from "./navigation.mjs";
import binary from "@sparticuz/chromium";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
const server = spawn(
  process.execPath,
  ["--import", "tsx", "server/index.mjs"],
  {
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      PORT: process.env.TEST_PORT || "4282",
      ORIGIN: "",
    },
    stdio: ["ignore", "pipe", "inherit"],
  },
);
let browser;
const url = "http://127.0.0.1:" + (process.env.TEST_PORT || 4282) + "/";
const errors = [];
const frames = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))),
      ),
  );
const click = (page, name) =>
  page.getByRole("button", { name, exact: true }).click();
const screen = async (page, name) => {
  await frames(page);
  const violations = await page.evaluate(() => {
    const g = document.querySelector("canvas").getBoundingClientRect();
    if (
      g.width !== innerWidth ||
      g.height !== innerHeight ||
      document.body.scrollHeight > innerHeight
    )
      return ["viewport"];
    return [...document.querySelectorAll("button,input,select")]
      .filter((b) => {
        const r = b.getBoundingClientRect();
        return (
          r.width > 0 &&
          (r.left < -1 ||
            r.top < -1 ||
            r.right > innerWidth + 1 ||
            r.bottom > innerHeight + 1)
        );
      })
      .map((b) => b.outerHTML.slice(0, 60));
  });
  assert.deepEqual(violations, []);
  if (process.env.CAPTURE)
    await page.screenshot({
      path: "docs/images/" + name + ".jpg",
      quality: 86,
    });
  console.log("verified", name);
};
async function load(page) {
  page.setDefaultTimeout(95000);
  page.on("pageerror", (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 260));
  });
  await page.goto(url);
  await page.getByText("Start match").waitFor();
}
try {
  await once(server.stdout, "data", { signal: AbortSignal.timeout(15000) });
  browser = await chromium.launch({
    executablePath: await binary.executablePath(),
    args: [...binary.args, "--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  if (process.env.NAV === "benchmark") {
    await benchmark({ browser, load, click, frames, screen });
    assert.deepEqual(errors, []);
  } else if (process.env.NAV) {
    await (
      process.env.NAV === "league"
        ? classroom
        : process.env.NAV === "features"
          ? features
          : navigation
    )({
      browser,
      load,
      click,
      screen,
      frames,
    });
    assert.deepEqual(errors, []);
  } else {
    const ctx = await browser.newContext({
      viewport: { width: 1366, height: 768 },
      hasTouch: true,
      reducedMotion: "reduce",
    });
    const p = await ctx.newPage();
    await load(p);
    await screen(p, "home");
    await click(p, "Local duel");
    await screen(p, "match");
    if (process.env.BENCH) {
      const fps = await p.evaluate(async () => {
        const gl = document.querySelector("canvas").getContext("webgl2");
        const extension = gl.getExtension("WEBGL_debug_renderer_info");
        const start = performance.now();
        for (let i = 0; i < 24; i++) {
          window.dispatchEvent(
            new KeyboardEvent("keydown", {
              key: i % 2 ? "ArrowLeft" : "ArrowRight",
            }),
          );
          await new Promise((r) => requestAnimationFrame(r));
        }
        gl.finish();
        return {
          fps: 24000 / (performance.now() - start),
          renderer: extension
            ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL)
            : "unknown",
        };
      });
      console.log("24 aim frames", fps);
    }
    await p.mouse.move(543, 432);
    await p.mouse.down();
    await p.mouse.move(493, 455, { steps: 2 });
    await p.mouse.up();
    await p.getByText("Red to flick").waitFor();
    await click(p, "Overhead view");
    await screen(p, "overhead");
    await click(p, "Pause");
    await click(p, "Main menu");
    await p.setViewportSize({ width: 390, height: 844 });
    await screen(p, "portrait-menu");
    await click(p, "Local duel");
    await screen(p, "portrait");
    const cdp = await ctx.newCDPSession(p);
    for (let [type, x, y] of [
      ["touchStart", 250, 515],
      ["touchMove", 273, 548],
      ["touchEnd", 0, 0],
    ])
      await cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: x ? [{ x, y }] : [],
      });
    await p.getByText("Red to flick").waitFor();
    await click(p, "Pause");
    await click(p, "Main menu");
    await click(p, "Pen collection");
    await click(p, "Next pen");
    await click(p, "Zoom in");
    await screen(p, "collection");
    await click(p, "Back");
    await click(p, "Environment · Teak Hall");
    await click(p, "Science Lab");
    await click(p, "Rainy day");
    await screen(p, "lab");
    await click(p, "College Studio");
    await click(p, "Morning");
    await click(p, "Back");
    await p.setViewportSize({ width: 844, height: 390 });
    await click(p, "Arcade");
    await screen(p, "landscape");
    await click(p, "Boost");
    await click(p, "Flick");
    await p.getByText(/CPU is aiming|scores|Draw/).waitFor();
    await click(p, "Pause");
    await click(p, "Main menu");
    await click(p, "Settings");
    await click(p, "Low");
    await p.getByLabel("Mute").check();
    await click(p, "Back");
    await p.setViewportSize({ width: 768, height: 1024 });
    await click(p, "Practice");
    await screen(p, "tablet");
    await click(p, "Pause");
    await click(p, "Main menu");
    await click(p, "Play online");
    await click(p, "Create room");
    const room = p.locator(".code");
    await room.waitFor();
    const q = await ctx.newPage();
    await load(q);
    await click(q, "Play online");
    await q.getByLabel("Room code").fill(await room.textContent());
    await click(q, "Join room");
    await q.getByText("Blue to flick").waitFor();
    await click(q, "Fly");
    await click(p, "Flick");
    // Both players use the default name, so the server appends a suffix.
    await p.getByText("Blue 2 to flick").waitFor();
    await q.keyboard.press("Escape");
    await q.getByText("Your turn").waitFor();
    await click(q, "Match menu");
    await click(q, "Leave room");
    await p.getByText(/Room closed/).waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "PASS · pointer, touch, camera, modes, inspection, preferences, two-page online duel and room exit",
    );
  }
} finally {
  if (errors.length) console.error(errors);
  await browser?.close();
  server.kill();
}
