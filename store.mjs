import { DatabaseSync } from "node:sqlite";
import {
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

// Only the desktop child owns this database. No HTTP route accepts storage requests.
export function openStore(root, now = () => new Date()) {
  mkdirSync(root, { recursive: true });
  const dir = join(root, "Backups");
  const db = new DatabaseSync(join(root, "journal.sqlite3"));
  db.exec(
    "PRAGMA synchronous=FULL; PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS spaces(name TEXT PRIMARY KEY, body TEXT NOT NULL)",
  );
  const get = db.prepare("SELECT body FROM spaces WHERE name=?");
  const put = db.prepare(
    "INSERT INTO spaces VALUES(?,?) ON CONFLICT(name) DO UPDATE SET body=excluded.body",
  );
  const allowed = new Set([
    "mgMine",
    "mgDemo",
    "mgSeries",
    "mgTheme",
    "mgLang",
    "mgPaper",
  ]);
  const daily = /^journal-\d{4}-\d{2}-\d{2}\.json$/;
  const latest = join(dir, "journal-latest.json");
  const temp = join(dir, "journal.tmp");
  function backup(file, body) {
    writeFileSync(temp, body, { flush: true, mode: 0o600 });
    renameSync(temp, file);
  }
  function files() {
    return readdirSync(dir)
      .filter((n) => daily.test(n))
      .sort();
  }
  function purge() {
    for (const file of [
      temp,
      latest,
      ...files().map((name) => join(dir, name)),
    ])
      rmSync(file, { force: true });
  }
  function read(name) {
    if (!allowed.has(name)) throw Error("Unknown space");
    return get.get(name)?.body ?? "";
  }
  function write(name, body, erase = false) {
    if (typeof body !== "string" || !body) throw Error("Invalid data");
    db.exec("BEGIN IMMEDIATE");
    let personal = name === "mgMine";
    try {
      const old = read(name);
      if (personal) {
        const encrypted = !!JSON.parse(body).encrypted;
        const wasEncrypted = !!(old && JSON.parse(old).encrypted);
        if (wasEncrypted && !encrypted) throw Error("Locked space");
        mkdirSync(dir, { recursive: true });
        if (erase || encrypted !== wasEncrypted) purge();
        else if (old && old !== body) {
          const today = "journal-" + now().toISOString().slice(0, 10) + ".json";
          if (!files().includes(today)) backup(join(dir, today), old);
          for (const name of files().slice(0, -7)) rmSync(join(dir, name));
        }
      }
      put.run(name, body);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    if (personal && !erase) {
      try {
        backup(latest, body);
      } catch {
        return "backup-failed";
      }
    }
    return "ok";
  }
  return { read, write, close: () => db.close() };
}
