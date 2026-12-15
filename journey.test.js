const assert = require("node:assert/strict"),
  { test } = require("node:test");
const J = require("./journey"),
  Orbit = require("./cosmos");
function entry(date, tags, attrs = {}) {
  return { date, text: "虚构原文", tags, ...attrs };
}
const fixture = {
  rows: [
    entry("2024-03-04", [
      ["睡眠", 4],
      ["安心", 0],
      ["旅行", 1],
    ]),
    entry("2024-02-29", [
      ["睡眠", 4],
      ["担心", 0],
      ["考试", 1],
    ]),
    entry("2024-03-01", [
      ["安心", 0],
      ["散步", 4],
      ["旅行", 1],
      ["出发", 7],
    ]),
    entry("2023-12-31", [["紧张", 0]]),
    entry("2024-03-04", [], { pinned: true }),
    entry("2024-03-02", [["私密", 1]], { excluded: true, top: true }),
  ],
};
test("Annual summaries keep missing months separate from zero mentions", () => {
  const report = J.annual(fixture, "2024");
  assert.equal(report.rows.length, 4);
  assert.equal(report.days, 3);
  const series = J.trend(report, "安心");
  assert.deepEqual(
    series.slice(0, 3).map((x) => x.percent),
    [null, 0, 67],
  );
  assert.equal(series[2].refs.length, 2);
  assert.equal(J.annual(fixture, "2023").rows.length, 1);
  assert.equal(fixture.rows[0].date, "2024-03-04");
});
test("Annual Markdown includes the observation, without diary text or excluded rows", () => {
  const text = J.markdown(J.annual(fixture, "2024"), "复盘 <a>");
  assert.ok(text.includes("复盘") && text.includes("安心 × 2"));
  assert.doesNotMatch(text, /虚构原文|私密|紧张|<a>/);
});
test("Chronology traces changes, recurring actions, goals, pins and first events", () => {
  const items = J.milestones(fixture);
  assert.deepEqual(
    items.filter((x) => x.kind === "event").map((x) => x.title),
    ["考试", "旅行", "虚构原文"],
  );
  assert.deepEqual(
    items.filter((x) => x.kind === "shift").map((x) => x.title),
    ["担心 → 安心"],
  );
  assert.deepEqual(
    items.filter((x) => x.kind === "practice").map((x) => [x.title, x.days]),
    [
      ["出发", 1],
      ["睡眠", 2],
    ],
  );
  assert.ok(items.every((x) => x.refs.every((r) => !r.excluded)));
});
test("Ambiguous dates, repeated entries on one day and long gaps do not imply turning points", () => {
  const rows = [
    entry("2026-01-01", [["安心", 0]]),
    entry("2026-01-02", [
      ["担心", 0],
      ["安心", 0],
      ["跑步", 4],
    ]),
    entry("2026-01-02", [["跑步", 4]]),
    entry("2026-01-03", [["焦虑", 0]]),
    entry("2026-01-15", [["安心", 0]]),
  ];
  assert.deepEqual(J.milestones({ rows }), []);
});
test("Memory opt-out leaves no timeline or report", () => {
  const d = { ...fixture, noMemory: true };
  assert.deepEqual(J.milestones(d), []);
  assert.equal(J.annual(d, "2024").rows.length, 0);
});
test("AI preview takes at most eight chronological, grounded leads", () => {
  const items = J.milestones({ rows: require("./timeline").series() });
  const sample = J.brief(items);
  assert.equal(sample.length, 8);
  assert.ok(
    sample.every(
      (x, i) => x.refs.length && (!i || x.date >= sample[i - 1].date),
    ),
  );
  assert.equal(new Set(sample.map((x) => x.kind)).size, 3);
});
test("Orbital perspective changes depth ordering and projected position", () => {
  const points = Orbit.layout(
    Array.from({ length: 1000 }, (_, i) => ({ type: i % 8, refs: [{}] })),
  );
  const a = Orbit.project(points, 720, 480, 0, 0, 1),
    b = Orbit.project(points, 720, 480, Math.PI / 2, 0.1, 1);
  assert.ok(a.every((p) => Number.isFinite(p.x + p.y + p.z + p.r) && p.r > 0));
  assert.notEqual(a[0].x, b[0].x);
  assert.notEqual(a[0].z, b[0].z);
});
test("Year notes round-trip separately from model inputs and reject malformed backups", () => {
  const engine = require("./engine"),
    example = { rows: [], edits: {}, yearNotes: { 2026: "私有观察" } };
  const d = engine.migrate(example);
  assert.deepEqual(d.yearNotes, example.yearNotes);
  assert.deepEqual(J.brief(J.milestones(d)), []);
  for (const yearNotes of [
    [],
    { 0: "a" },
    { 2026: 5 },
    { 2026: "a".repeat(3001) },
  ])
    assert.throws(() => engine.migrate({ ...example, yearNotes }));
});
