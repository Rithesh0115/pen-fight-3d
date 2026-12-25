import binary from "@sparticuz/chromium";
import { chromium } from "playwright";
import assert from "node:assert";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (await binary.executablePath()),
  args: [...binary.args, "--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  for (const width of [390, 1366]) {
    let page = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 768 },
      hasTouch: width === 390,
    });
    page.setDefaultTimeout(120000);
    page.on("pageerror", console.error);
    await page.goto(new URL("../../dist/index.html", import.meta.url).href);
    await page.getByText("Start game", { exact: false }).click();
    const wait = async (t) =>
      page.locator("nav").filter({ hasText: t }).waitFor({ timeout: 60000 });
    await wait("Blue to flick");
    await page.getByLabel("Game settings").click();
    await page.locator("dialog input[type=range]").press("End");
    await page.getByLabel("Reduce motion").check();
    await page.getByText("Done", { exact: true }).click();
    if (width === 390)
      await page.screenshot({ path: "/tmp/phase7.png", timeout: 45000 });
    const arcade = async () => {
      await page.getByLabel("Game mode").selectOption("Arcade");
      await wait("Blue to flick");
    };
    await arcade();
    await page.getByLabel("Arena").selectOption("1");
    await wait("Blue to flick");
    await page.getByLabel("Pen", { exact: true }).selectOption("1");
    await wait("Blue to flick");
    await page.getByText("Boost +25%").click();
    for (let slider of await page.locator("footer input[type=range]").all())
      await slider.press("End");
    await page.locator("footer .fire").click();
    await wait("Red wins");
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.reload();
    await page.getByText("Start game", { exact: false }).click();
    await wait("Blue to flick");
    await arcade();
    await page
      .getByLabel("Pen", { exact: true })
      .selectOption("2", { timeout: 5000 });
    await wait("Blue to flick");
    console.log(width, "arcade score and unlock passed");
    await page.goto("about:blank");
  }
} finally {
  await browser.close();
}
