import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  mkdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openStore } from "./store.mjs";

function temp(t) {
  const root = mkdtempSync(join(tmpdir(), "mg-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}
test("Desktop journal survives reopening, limits daily snapshots and restores JSON", (t) => {
  const root = temp(t),
    dir = join(root, "Backups");
  let day = 1;
  const store = openStore(root, () => new Date(Date.UTC(2026, 0, day)));
  try {
    assert.throws(() => store.read("../files"));
    store.write("mgSeries", "{}");
    assert.throws(() => readdirSync(dir));
    for (; day <= 12; day++)
      assert.equal(
        store.write("mgMine", JSON.stringify({ text: "散步" + day })),
        "ok",
      );
    assert.equal(readdirSync(dir).length, 8);
  } finally {
    store.close();
  }
  const reopened = openStore(root);
  try {
    assert.equal(JSON.parse(reopened.read("mgMine")).text, "散步12");
    const previous = readFileSync(join(dir, "journal-2026-01-12.json"), "utf8");
    assert.equal(JSON.parse(previous).text, "散步11");
    reopened.write("mgMine", previous);
    assert.equal(reopened.read("mgMine"), previous);
  } finally {
    reopened.close();
  }
});
test("Encryption clears managed plaintext copies and erase clears backups", (t) => {
  const root = temp(t),
    dir = join(root, "Backups"),
    store = openStore(root);
  try {
    store.write("mgMine", '{"text":"one"}');
    store.write("mgMine", '{"text":"two"}');
    const sealed = '{"encrypted":true,"cipher":"example"}';
    store.write("mgMine", sealed);
    assert.deepEqual(readdirSync(dir), ["journal-latest.json"]);
    assert.equal(
      readFileSync(join(dir, "journal-latest.json"), "utf8"),
      sealed,
    );
    assert.throws(() => store.write("mgMine", "{}"));
    assert.equal(store.read("mgMine"), sealed);
    store.write("mgMine", sealed, true);
    assert.deepEqual(readdirSync(dir), []);
  } finally {
    store.close();
  }
});
test("Backup failure is reported separately from a committed write", (t) => {
  const root = temp(t),
    store = openStore(root);
  try {
    mkdirSync(join(root, "Backups", "journal-latest.json"), {
      recursive: true,
    });
    assert.equal(store.write("mgMine", "{}"), "backup-failed");
    assert.equal(store.read("mgMine"), "{}");
  } finally {
    store.close();
  }
});
