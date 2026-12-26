import assert from "node:assert/strict";
export async function features({ browser, load, click, screen, frames }) {
  const p = await browser.newPage({
    viewport: { width: 960, height: 600 },
    reducedMotion: "no-preference",
  });
  await p.addInitScript(() => {
    if (!localStorage.getItem("lastbell3"))
      localStorage.setItem("lastbell3", JSON.stringify({ quality: 0 }));
  });
  await load(p);
  const button = (name) => p.getByRole("button", { name, exact: true });
  await click(p, "Tournament");
  const entrant = p.getByLabel("Entrant 1");
  await entrant.fill("Red");
  assert.equal(await button("Start tournament").isDisabled(), true);
  await entrant.fill("Rithesh");
  await screen(p, "tournament");
  await click(p, "Start tournament");
  await p.getByText("Rithesh to flick").waitFor();
  await p.getByText(/Semifinal 1/).waitFor();
  await click(p, "Pause");
  await click(p, "Restart match");
  await p.getByText("Rithesh to flick").waitFor();
  await click(p, "Pause");
  await click(p, "Main menu");
  await click(p, "Practice");
  await frames(p);
  await screen(p, "practice-paths");
  await click(p, "Paths on");
  await button("Paths off").waitFor();
  await click(p, "Flick");
  await button("Replay").waitFor();
  await p.getByText(/Chalk 1\/3/).waitFor();
  await click(p, "Replay");
  await button("Return to match").waitFor();
  assert.equal(await button("Flick").count(), 0);
  await screen(p, "slow-replay");
  await p.keyboard.press("Escape");
  await p.getByText(/Chalk 1\/3/).waitFor();
  await click(p, "Pause");
  await click(p, "Main menu");
  await click(p, "Arcade");
  await click(p, "Upgrades");
  assert.equal(
    await p.getByRole("button", { name: /Turbo/ }).isDisabled(),
    true,
  );
  await click(p, "Return to match");
  // This line knocks the second default pen over the edge in one shot.
  await p.getByLabel("Power", { exact: true }).press("End");
  await p.getByLabel("Power", { exact: true }).blur();
  for (let i = 0; i < 6; i++) await p.keyboard.press("ArrowLeft");
  await click(p, "Flick");
  await button("Skip").waitFor();
  await screen(p, "knockout");
  await p.getByText("Blue scores").waitFor();
  await p.getByText(/1 Arcade point/).waitFor();
  await click(p, "Replay");
  await button("Return to match").waitFor();
  await click(p, "Return to match");
  await p.getByText(/1 Arcade point/).waitFor();
  await click(p, "Main menu");
  await click(p, "Arcade");
  await click(p, "Upgrades");
  await p.getByRole("button", { name: /Turbo/ }).click();
  await screen(p, "arcade-upgrades");
  await click(p, "Return to match");
  assert.equal(await button("Turbo").isEnabled(), true);
  const save = await p.evaluate(() =>
    JSON.parse(localStorage.getItem("lastbell3")),
  );
  assert.equal(save.ability, 1);
  assert.equal(save.points, 1);
  console.log(
    "PASS · bracket, restart, chalk, paths, replay, knockout and saved abilities",
  );
}
