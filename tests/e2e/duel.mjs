import binary from "@sparticuz/chromium";
import { chromium } from "playwright";
import assert from "node:assert";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || (await binary.executablePath()),
  args: [...binary.args, "--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const a = await browser.newPage(),
    b = await browser.newPage({ viewport: { width: 390, height: 844 } });
  for (const p of [a, b]) {
    p.setDefaultTimeout(120000);
    p.on("pageerror", console.error);
    await p.goto("http://127.0.0.1:4173/");
    await p.getByRole("button", { name: "Online", exact: true }).click();
    await p.locator(".launch").click();
  }
  await a.getByText("Create room").click();
  const code = await a.locator("nav b").innerText();
  await b.getByLabel("Room code").fill(code);
  await b.getByText("Join room").click();
  for (const p of [a, b])
    await p.getByRole("button", { name: "Ready", exact: true }).click();
  await a.getByText("Your turn").waitFor();
  assert(await b.locator("footer .fire").isDisabled());
  for (const slider of await a.locator("footer input[type=range]").all())
    await slider.press("End");
  await a.locator("footer .fire").click();
  for (const p of [a, b]) await p.getByText(/Red wins the round/).waitFor();
  console.log("Both browsers agree on result");
} finally {
  await browser.close();
}
