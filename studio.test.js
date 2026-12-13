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
const Studio = require("./reflection.js");
test("Markdown date metadata is separated from the entry", () => {
  assert.deepEqual(
    Studio.fromFile("plan.md", "---\ndate: 2026-03-02\n---\n# 计划"),
    ["@2026-03-02\n# 计划"],
  );
  assert.deepEqual(Studio.fromFile("2026-02-28 Note.md", "正文"), [
    "@2026-02-28\n正文",
  ]);
  assert.throws(() => Studio.fromFile("export.zip", "not markdown"));
});
test("Active ChatGPT branch imports user text only", () => {
  const msg = (role, text, parent = null) => ({
    parent,
    message: {
      author: { role },
      create_time: 0,
      content: { content_type: "text", parts: [text] },
    },
  });
  const file = {
    current_node: "b",
    mapping: {
      a: msg("user", "周末"),
      b: msg("assistant", "模型文字", "a"),
      c: msg("user", "另一分支", "a"),
    },
  };
  assert.deepEqual(
    Studio.fromFile("conversations.json", JSON.stringify([file])),
    ["@1970-01-01\n周末"],
  );
  file.mapping.a.parent = "b";
  assert.throws(() =>
    Studio.fromFile("conversations.json", JSON.stringify(file)),
  );
});
test("Weekly reflections exclude private rows and respect a disabled memory", () => {
  const d = E.migrate(legacy()),
    end = d.rows.at(-1).date;
  d.rows.at(-1).excluded = true;
  const w = Studio.week(d, end, T);
  assert.equal(w.rows.length, 6);
  assert.equal(w.past.length, 7);
  assert.ok(w.refs.every((r) => !r.excluded && w.rows.includes(r)));
  d.noMemory = true;
  assert.equal(Studio.week(d, end, T).refs.length, 0);
});
test("Weekly summaries respect hidden relationships", () => {
  const d = E.migrate({
    rows: ["2026-04-11", "2026-04-12"].map((date) => ({
      text: "散步放松",
      date,
      tags: [
        ["散步", 4],
        ["放松", 0],
      ],
    })),
    edits: {},
  });
  assert.equal(Studio.week(d, "2026-04-12", T).pair.count, 2);
  d.edits[JSON.stringify(["放松", "散步"].sort())] = { hidden: true };
  assert.equal(Studio.week(d, "2026-04-12", T).pair, undefined);
});
test("Semantic candidates require a returned quote from the eligible entry", async () => {
  const rows = [{ id: "m", text: "午后在河边散步" }],
    weights = new Map([["m", 0.75]]);
  const read = (quote) =>
    M.corroborate("遛弯", rows, [], weights, async () => ({ quote }));
  assert.deepEqual(await read("没有原文"), []);
  assert.deepEqual(await read(""), []);
  assert.equal((await read("河边散步"))[0].row.id, "m");
  rows[0].excluded = true;
  assert.deepEqual(await read("河边散步"), []);
});
test("Latest occurrence and literal matches stay ahead of embedding candidates", async () => {
  const rows = [
      { id: "a", text: "河边散步" },
      { id: "b", text: "公园走走" },
    ],
    hits = [{ row: rows[0] }];
  for (const q of ["河边", "最近一次散步"])
    assert.deepEqual(
      await M.corroborate(q, rows, hits, new Map([["b", 0.89]]), () =>
        assert.fail(),
      ),
      hits,
    );
});
test("Preview detects duplicates across journals, drafts and files without mutating them", () => {
  const date = "2026-01-07";
  const d = {
    rows: [{ date, text: "散步  回家" }],
    drafts: [{ date, body: "@2026-01-06\n睡眠\n---\n画画" }],
  };
  const before = structuredClone(d);
  const items = E.planImport(
    [
      "散步\n回家",
      "@2026-01-06\n睡眠",
      "画画",
      "@2026-01-08\n画画\r\n---\r\n跑步",
      "跑步",
      " ",
      "x".repeat(6001),
    ],
    d,
    date,
  );
  assert.deepEqual(
    items.filter((x) => x.selected).map((x) => [x.date, x.body]),
    [
      ["2026-01-08", "画画"],
      [date, "跑步"],
    ],
  );
  assert.equal(items.filter((x) => x.duplicate).length, 4);
  assert.equal(items.filter((x) => x.invalid).length, 2);
  assert.deepEqual(d, before);
});
test("Scope is anchored to the latest eligible date, including both endpoints", () => {
  const rows = [
    "2026-02-01",
    "2026-01-26",
    "2026-01-25",
    "2026-01-03",
    "2026-01-02",
    "2026-05-30",
  ].map((date, id) => ({ id, date, pinned: id > 3, excluded: id === 5 }));
  const get = (range) =>
    M.scope(rows, rows.slice(1, 3), range).map((r) => r.id);
  assert.deepEqual(get("7"), [0, 1]);
  assert.deepEqual(get("30"), [0, 1, 2, 3]);
  assert.deepEqual(get("pinned"), [4]);
  assert.deepEqual(get("visible"), [1, 2]);
  assert.deepEqual(get("all"), [0, 1, 2, 3, 4]);
  assert.deepEqual(
    M.scope(E.allowed({ noMemory: true }, rows), rows, "all"),
    [],
  );
});
test("Long journals retain older matching and pinned sources within the 60-vector budget", () => {
  const rows = Array.from({ length: 110 }, (_, id) => ({
    id,
    date: new Date(Date.UTC(2026, 0, 1 + id)).toISOString().slice(0, 10),
    tags: id === 2 ? [["散步", 4]] : [],
    text: id === 3 ? "出门赏花" : "虚构",
    pinned: id <= 1,
    excluded: id === 0,
  }));
  const ids = M.vectorPool("哪次出去走走和赏花", rows).map((r) => r.id);
  assert.equal(new Set(ids).size, 60);
  assert.equal(ids.length, 60);
  assert.ok([1, 2, 3, 109].every((id) => ids.includes(id)));
  assert.ok(!ids.includes(0));
  assert.equal(rows[0].id, 0);
});
