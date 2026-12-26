import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";

export class Ratings {
  constructor(file = ":memory:") {
    this.temporary = file === ":memory:";
    this.db = new DatabaseSync(file);
    this.db.exec(`CREATE TABLE IF NOT EXISTS players(
      id INTEGER PRIMARY KEY, token TEXT UNIQUE NOT NULL,
      rating INTEGER NOT NULL DEFAULT 1000, wins INTEGER NOT NULL DEFAULT 0,
      losses INTEGER NOT NULL DEFAULT 0)`);
    this.byKey = this.db.prepare("SELECT * FROM players WHERE token=?");
    this.create = this.db.prepare("INSERT INTO players(token) VALUES(?)");
    this.change = this.db.prepare(
      "UPDATE players SET rating=rating+?,wins=wins+?,losses=losses+? WHERE id=?",
    );
    this.best = this.db.prepare(
      "SELECT id,rating,wins,losses FROM players WHERE wins+losses>0 ORDER BY rating DESC,wins DESC,id ASC LIMIT 10",
    );
  }
  profile(token) {
    if (typeof token === "string" && /^[a-f0-9]{48}$/.test(token)) {
      const profile = this.byKey.get(token);
      if (profile) return profile;
    }
    const key = randomBytes(24).toString("hex");
    this.create.run(key);
    return this.byKey.get(key);
  }
  board() {
    return { temporary: this.temporary, leaders: this.best.all() };
  }
  award(players, winner) {
    const [a, b] = players.map((p) => p.profile);
    const delta = Math.round(
      32 *
        ((winner === 0 ? 1 : 0) -
          1 / (1 + 10 ** ((b.rating - a.rating) / 400))),
    );
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.change.run(delta, 1 - winner, winner, a.id);
      this.change.run(-delta, winner, 1 - winner, b.id);
      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
    return [a, b].map((p, i) => ({
      id: p.id,
      delta: i ? -delta : delta,
      rating: p.rating + (i ? -delta : delta),
    }));
  }
}
