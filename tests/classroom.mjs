import assert from "node:assert/strict";
export async function classroom({ browser, load, click, frames, screen }) {
  const p = await browser.newPage({
    viewport: { width: 1160, height: 700 },
    hasTouch: true,
  });
  await p.addInitScript(() =>
    localStorage.setItem(
      "lastbell3",
      JSON.stringify({ quality: 1, cinema: false }),
    ),
  );
  await load(p);
  const back = async () => {
    await click(p, "Pause");
    await click(p, "Main menu");
  };
  const item = (name) => p.getByRole("button", { name });
  await click(p, "Classroom League");
  assert.equal(await item(/Ravi/).isDisabled(), true);
  await item(/Isha/).click();
  await p.getByText(/Class qualifier/).waitFor();
  await back();
  await click(p, "Classroom League");
  await click(p, "Challenges");
  await screen(p, "league");
  await item(/First contact/).click();
  await p.getByLabel("Power", { exact: true }).press("End");
  await click(p, "Flick");
  await p.getByText("Badge earned").waitFor();
  assert.equal(
    await p.evaluate(() => JSON.parse(localStorage.lastbell3).badges),
    1,
  );
  await click(p, "Next challenge");
  await p.getByText(/Move the eraser/).waitFor();
  await screen(p, "eraser");
  await back();
  await click(p, "Classroom League");
  await click(p, "Battle Royale");
  await item(/8 pens/).click();
  await p.getByText(/8 left/).waitFor();
  await click(p, "Overhead view");
  await frames(p);
  await frames(p);
  await screen(p, "royale");
  await click(p, "Flick");
  await p.getByText("CPU is aiming").waitFor();
  await back();
  await click(p, "Ranked");
  await p.getByText(/Ratings reset/).waitFor();
  await item(/Find opponent/).click();
  await p.getByText(/Looking for an opponent/).waitFor();
  await click(p, "Cancel search");
  await click(p, "Back");
  await click(p, "Local duel");
  await click(p, "Move view");
  await click(p, "First person");
  await click(p, "Precision");
  await p.getByLabel("Side spin").press("End");
  await p.getByLabel("Contact point").press("ArrowLeft");
  await frames(p);
  await p.getByLabel("Contact point").blur();
  await screen(p, "precision");
  assert.equal(await p.getByLabel("Side spin").inputValue(), "100");
  await p.getByText("Blue to flick").waitFor();
  await p.setViewportSize({ width: 844, height: 390 });
  await screen(p, "precision-wide");
  await p.setViewportSize({ width: 390, height: 844 });
  await screen(p, "precision-mobile");
  await p.getByRole("button", { name: "Close precision" }).tap();
  await p.getByRole("button", { name: "Move view" }).tap();
  await item("Orbit left").tap();
  await item("Raise camera").tap();
  await item("Close camera controls").tap();
  await p.getByText("Blue to flick").waitFor();
  await item(/^Flick$/i).tap();
  await p.getByText(/In motion|Red to flick|scores|Draw/).waitFor();
  console.log(
    "PASS · career, challenge progression, royale, ranked queue, first-person precision and touch shot",
  );
}
