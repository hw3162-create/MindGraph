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
    ).length,
    0,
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
test("Upgrade a legacy draft, edit one of two and preserve the other", () => {
  const d = E.migrate({
    ...legacy(),
    draft: { id: "new", body: "散步", date: "2026-11-22" },
  });
  const first = d.drafts[0];
  assert.equal(first.entryId, null);
  const second = {
    id: E.uid(),
    name: "考试",
    entryId: d.rows[0].id,
    body: "虚构",
  };
  E.putDraft(d, second);
  E.putDraft(d, { ...first, name: "周末" });
  assert.equal(d.drafts.length, 2);
  assert.deepEqual(E.migrate(d), d);
  E.purge(d, second.entryId);
  assert.deepEqual(
    d.drafts.map((x) => x.name),
    ["周末"],
  );
  E.dropDraft(d, first.id);
  assert.equal(d.drafts.length, 0);
});
test("Reject invalid weights, malformed drafts and orphaned edits", () => {
  const d = { id: "a", name: "示例", body: "正文", entryId: null };
  for (const extra of [
    { priority: "2" },
    { priority: 3 },
    { drafts: [d, d] },
    { drafts: [{ ...d, check: 5 }] },
    { drafts: [{ ...d, entryId: "missing" }] },
  ])
    assert.throws(() => E.migrate({ ...legacy(), ...extra }));
});
test("Ten years of calendar data retains both endpoints, leap days and missing periods", () => {
  const rows = ["2020-01-01", "2020-02-29", "2025-01-02", "2029-12-31"].map(
    (date, i) => ({ date, tags: i === 2 ? [] : [["平静", 0]] }),
  );
  const bins = T.calendar(rows, rows[0].date, rows[3].date);
  assert.ok(bins.length <= 91);
  assert.equal(
    bins.reduce((n, x) => n + x.total, 0),
    4,
  );
  assert.equal(bins.flatMap((x) => x.entries).length, 3);
  assert.equal(bins.at(-1).to, rows[3].date);
  assert.equal(bins[0].from, rows[0].date);
  assert.ok(bins.some((x) => !x.total));
  for (let i = 1; i < bins.length; i++)
    assert.equal(T.day(bins[i].from) - T.day(bins[i - 1].to), 1);
});
test("Local safety routing tolerates spacing and punctuation", () => {
  for (const input of [
    "想 伤害 自己",
    "我不想活下去",
    "SELF-HARM",
    "end my life",
    "Ｉ want to die",
  ])
    assert.ok(E.risk(input));
  assert.ok(!E.risk("今天有点疲惫，想休息一下"));
});
test("Vector scores reorder matching records without adding unsupported ones", () => {
  const rows = ["公园散步", "公园读书", "学校"].map((text, id) => ({
    text,
    id,
    tags: [],
  }));
  assert.deepEqual(
    M.retrieve(
      "公园",
      rows,
      [],
      [],
      new Map([
        [1, 0.8],
        [2, 1],
      ]),
    ).map((h) => h.row.id),
    [1, 0],
  );
});
