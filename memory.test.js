const { test } = require("node:test");
const assert = require("node:assert/strict");
const { retrieve } = require("./memory");
const row = (label, pinned = false) => ({
  tags: [[label, 0]],
  text: label,
  pinned,
});
const rows = ["焦虑", "汇报", "拖延", "失眠"].map((l) => row(l));
const edges = ["焦虑", "汇报", "拖延"].map((l, i) => ({
  pair: [l, rows[i + 1].text],
  count: 1,
}));
test("Synonym starts traversal and stops after two hops", () => {
  const hits = retrieve("心慌", rows, edges);
  assert.deepEqual(
    hits.map((x) => x.row.text),
    ["焦虑", "汇报", "拖延"],
  );
  assert.deepEqual(hits[2].path, ["焦虑", "汇报", "拖延"]);
});
test("Hidden links are excluded", () => {
  assert.equal(
    retrieve("焦虑", rows, [{ ...edges[0], hidden: true }, ...edges.slice(1)])
      .length,
    1,
  );
});
test("Pinning prioritizes only relevant evidence", () => {
  const list = [row("焦虑"), row("焦虑", true), row("平静", true)];
  const hits = retrieve("焦虑", list, []);
  assert.deepEqual(
    hits.map((h) => h.id),
    [1, 0],
  );
});
test("Matching uses model labels present in this space", () => {
  assert.equal(retrieve("烦乱", rows, [], ["不存在"]).length, 0);
  assert.equal(retrieve("烦乱", rows, [], ["焦虑"])[0].row.text, "焦虑");
});
test("A confirmed path takes precedence over a single co-occurrence", () => {
  const hits = retrieve("焦虑", rows, [
    edges[0],
    { pair: ["焦虑", "失眠"], ok: true, count: 1, note: "用户备注" },
  ]);
  assert.equal(hits[1].links[0].note, "用户备注");
});
test("Reserve a related result even with many direct hits", () => {
  const hits = retrieve(
    "焦虑",
    [...Array(6).fill(row("焦虑")), row("汇报")],
    edges,
  );
  assert.equal(hits.length, 4);
  assert.deepEqual(hits[3].path, ["焦虑", "汇报"]);
});
