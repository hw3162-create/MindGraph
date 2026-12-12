const { test } = require("node:test");
const assert = require("node:assert/strict");
const t = require("./timeline");
const sample = t.series();
test("90 calendar days with recognized categories", () => {
  assert.equal(sample.length, 90);
  assert.equal(t.day(sample.at(-1).date) - t.day(sample[0].date), 89);
  assert.equal(new Set(sample.map((r) => r.date)).size, 90);
  assert.ok(
    sample.every((r) =>
      r.tags.every(([label, type]) => label && type >= 0 && type <= 4),
    ),
  );
});
test("UTC calendar arithmetic ignores daylight saving and handles leap years", () => {
  assert.equal(t.iso(t.day("2024-02-28") + 1), "2024-02-29");
  assert.equal(t.iso(t.day("2026-11-01") + 1), "2026-11-02");
});
test("Snapshot includes both boundaries and no future entry", () => {
  const a = t.range(sample, sample[4].date, sample[10].date);
  assert.deepEqual(a, sample.slice(4, 11));
  assert.deepEqual(t.range(sample, "2025-01-01", "2025-02-02"), []);
});
test("Only evidence within the slice supports a pair", () => {
  const a = t.graph([sample[0]]);
  assert.equal(a.nodes.length, 3);
  assert.equal(a.edges.length, 3);
  const key = a.edges[0].key;
  const b = t.graph([sample[0]], { [key]: { hidden: true } });
  assert.equal(b.edges.length, 2);
  assert.ok(b.edges.every((e) => e.refs.length === 1));
});
test("Change report preserves numerator, evidence and confirmation history", () => {
  const a = sample.slice(0, 45),
    b = sample.slice(45);
  const key = t.graph(a).edges[0].key;
  const [nodes, edges] = t.compare(a, b, {
    [key]: { log: [{ ok: true, date: "2026-12-12" }] },
  });
  assert.ok(edges.some((x) => x.log.length === 1));
  const calm = nodes.find((n) => n.label === "平静");
  assert.equal(calm.left.length, 2);
  assert.equal(calm.right.length, 17);
  assert.equal(calm.change, 15);
  assert.ok(calm.right.every((r) => b.includes(r)));
});
test("Empty periods preserve evidence without division", () => {
  const [nodes, edges] = t.compare([], sample);
  assert.ok(nodes.every((x) => x.left.length === 0 && x.right.length > 0));
  assert.deepEqual(t.compare([], []), [[], []]);
  assert.ok(edges.length > 0);
});
test("Hop boundary is independent of edge order", () => {
  const links = [
    ["B", "C"],
    ["C", "D"],
    ["A", "B"],
  ].map((pair) => ({ pair }));
  assert.deepEqual([...t.neighborhood("A", links, 1)], ["A", "B"]);
  assert.deepEqual([...t.neighborhood("A", links, 2)], ["A", "B", "C"]);
});
