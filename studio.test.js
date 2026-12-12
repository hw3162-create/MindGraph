const { test } = require("node:test");
const assert = require("node:assert/strict");
const E = require("./engine"),
  V = require("./vault"),
  T = require("./timeline"),
  M = require("./memory");
const legacy = () => ({ rows: T.series().slice(0, 30), edits: {} });
test("Legacy upgrade is non-mutating and stable across saves", () => {
  const old = legacy(),
    d = E.migrate(old);
  assert.equal(old.version, undefined);
  assert.equal(d.version, 2);
  assert.equal(new Set(d.rows.map((r) => r.id)).size, 30);
  assert.deepEqual(E.migrate(JSON.parse(JSON.stringify(d))), d);
  assert.equal(T.graph(d.rows).edges.length, T.graph(old.rows).edges.length);
});
test("Reject malformed dates, labels and unknown versions", () => {
  for (const value of [
    { version: 99 },
    { rows: [{ text: "", date: "2027-02-29", tags: [] }] },
    { rows: [{ text: "", date: "2026-10-09", tags: [["坏", 8]] }] },
  ])
    assert.throws(() => E.migrate({ ...legacy(), ...value }));
});
test("Evidence checks reject duplicates and inventions", () => {
  assert.throws(() => E.resolve("今天好", ["焦虑"]));
  assert.throws(() =>
    E.validateTags(
      [
        ["散步", 4],
        ["散步", 4],
      ],
      "散步",
    ),
  );
  assert.throws(() => E.validateTags([["焦虑", 0]], "散步"));
  assert.deepEqual(
    E.infer("同事说自己焦虑，我却感到平静。").filter((t) => t[1] === 0),
    [["平静", 0]],
  );
});
test("Directional proposals require supporting quotes and valid IDs", () => {
  const r = {
    text: "散步之后心里平静。",
    id: E.uid(),
    tags: [
      ["散步", 4],
      ["平静", 0],
    ],
  };
  r.entities = E.entities(r);
  const [l] = E.proposals(r);
  assert.equal(l.kind, "PRECEDES");
  assert.ok(E.checkRelation(l, r));
  for (const patch of [
    { from: "unknown" },
    { end: 99 },
    { quote: "伪造" },
    { kind: "other" },
  ])
    assert.throws(() => E.checkRelation({ ...l, ...patch }, r));
});
test("Alias changes are reversible and preserve source labels", () => {
  const d = E.migrate(legacy()),
    initial = structuredClone(d.rows[0].tags);
  d.aliases = [["考试", "开会"]];
  E.applyAliases(d);
  assert.notDeepEqual(d.rows[0].tags, initial);
  d.aliases = [];
  E.applyAliases(d);
  assert.deepEqual(d.rows[0].tags, initial);
});
test("Journal deletion purges dependent chats, notes and draft", () => {
  const d = E.migrate(legacy()),
    id = d.rows.shift().id;
  d.memories = [{ sources: [id] }];
  d.chats = [{ turns: [{ sources: [id] }] }];
  d.draft = { id };
  E.purge(d, id);
  assert.deepEqual([d.memories, d.chats, d.draft], [[], [], undefined]);
  assert.equal(d.rows.length, 29);
});
test("Hidden and globally disabled memory never enters retrieval", () => {
  const d = E.migrate(legacy());
  d.rows[0].excluded = true;
  assert.ok(!M.retrieve("考试", d.rows, []).some((h) => h.row.excluded));
  assert.equal(E.allowed(d, d.rows).length, 29);
  d.noMemory = true;
  assert.equal(E.allowed(d, d.rows).length, 0);
});
test("Vector ranking, zero vectors and citation bounds", () => {
  assert.equal(E.cosine([1, 0], [1, 0]), 1);
  assert.equal(E.cosine([0], [1]), 0);
  assert.equal(
    M.retrieve(
      "不匹配",
      [{ text: "", tags: [], id: "one" }],
      [],
      [],
      new Map([["one", 0.88]]),
    )[0].row.id,
    "one",
  );
  assert.ok(E.validCitations("来自 [1]", 1));
  assert.ok(!E.validCitations("[2]", 1));
  assert.ok(!E.validCitations("无引用", 1));
});
test("Encrypted journal authenticates backup and rejects tampering and wrong key", async () => {
  const raw = JSON.stringify(legacy()),
    key = await V.derive("fictional-testing-only"),
    a = await V.seal(raw, key),
    b = await V.seal(raw, key);
  assert.notEqual(a.iv, b.iv);
  assert.equal(await V.open(a, key), raw);
  assert.ok(!JSON.stringify(a).includes("焦虑"));
  await assert.rejects(V.open(a, await V.derive("wrong-test-key", a.salt)));
  await assert.rejects(
    V.open(
      { ...a, body: (a.body.startsWith("A") ? "B" : "A") + a.body.slice(1) },
      key,
    ),
  );
});
test("Known vocabulary takes precedence over wrong model categories", () =>
  assert.deepEqual(E.resolve("散步", [["散步", 5]]), [["散步", 4]]));
