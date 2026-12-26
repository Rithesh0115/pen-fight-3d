import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { Ratings } from "../server/league.mjs";
const folder = mkdtempSync(join(tmpdir(), "pen-elo-"));
try {
  const file = join(folder, "scores.sqlite");
  const db = new Ratings(file);
  const x = db.profile(),
    y = db.profile();
  db.award([{ profile: x }, { profile: y }], 1);
  const board = db.board();
  db.db.close();
  const again = new Ratings(file);
  assert.equal(board.temporary, false);
  assert.deepEqual(again.board(), board);
  assert.equal(again.profile(y.token).rating, 1016);
  assert.equal(again.profile(x.token).losses, 1);
  again.db.close();
  console.log(
    "PASS · SQLite ratings and anonymous profiles survive reopening a disk-backed database",
  );
} finally {
  rmSync(folder, { force: true, recursive: true });
}
