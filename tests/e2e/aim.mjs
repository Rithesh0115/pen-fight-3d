import binary from "@sparticuz/chromium";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (await binary.executablePath()),
  args: [...binary.args, "--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  p.setDefaultTimeout(90000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(new URL("../../dist/index.html", import.meta.url).href);
  await p.getByText("2 players", { exact: true }).click();
  await p.locator(".player").first().click();
  await p.getByLabel("Player name").fill("Rithesh");
  await p.getByText("Pencil", { exact: true }).click();
  await p.locator(".launch").click();
  await p.getByText(/Room sound/).click();
  await p.locator(".launch").click();
  await p.getByText(/Rithesh to flick/).waitFor();
  await p.getByText(/Room sound · On/).click();
  for (const top of [false, true]) {
    if (top) {
      await p.getByText("Reset", { exact: true }).click();
      await p.getByText(/Rithesh to flick/).waitFor();
      await p.getByText("Top view", { exact: true }).click();
      await p.waitForTimeout(450);
    }
    const r = await p.locator("section canvas").boundingBox();
    const slope = Math.tan((21 * Math.PI) / 180),
      pitch = top ? Math.PI / 2 : 1.01,
      d = (0.39 * r.height) / (r.width * slope) + 0.25 * Math.cos(pitch);
    const x = r.x + r.width / 2,
      y =
        r.y +
        r.height / 2 +
        (0.095 * Math.sin(pitch) * r.height) /
          (2 * slope * (d - 0.095 * Math.cos(pitch)));
    const touch = await p.context().newCDPSession(p);
    for (const [type, dy] of [
      ["touchStart", 0],
      ["touchMove", 25],
      ["touchEnd", 25],
    ]) {
      await touch.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y: y + dy }],
      });
    }
    await p
      .locator("nav")
      .filter({ hasText: /Red to flick|wins|Draw/ })
      .waitFor();
    console.log(top ? "Overhead" : "Angled", "touch shot passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
