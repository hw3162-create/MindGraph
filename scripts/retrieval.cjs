// All rows and expected single-source matches are synthetic.
const E = require("../engine.js"),
  M = require("../memory.js"),
  T = require("../timeline.js"),
  assert = require("node:assert/strict");
const origin = "http://127.0.0.1:" + Number(process.env.MINDGRAPH_PORT || 5187);
const fixtures = [
  [
    "周一在办公室做项目汇报，我紧张得说话打结。",
    "项目汇报",
    "给团队介绍进度时怯场",
  ],
  ["凌晨翻来覆去没合眼，失眠让我第二天很疲惫。", "失眠", "夜里睡不着"],
  ["晚饭后和朋友在河边散步，聊了很多。", "河边散步", "沿着水岸遛弯"],
  ["等待面试结果时，我一整天都很焦虑。", "面试", "求职之后等答复"],
  ["早上在公园跑步五公里，我感到放松。", "跑步", "清晨慢跑锻炼"],
  ["弟弟准备考试，我陪他一起复习。", "考试", "帮家人备考"],
  ["妈妈寄来了手写信，我读完觉得很安心。", "手写信", "母亲来信"],
  ["我拖延了两周，今天终于动笔写第一章。", "拖延", "迟迟没开始写作"],
  ["周三加班到深夜，回家只想休息。", "加班", "下班太晚"],
  ["午后在图书馆读书，周围很安静。", "图书馆", "去藏书的地方阅读"],
  ["和伴侣争吵后，我尝试说出自己的需要。", "争吵", "对象和我发生口角"],
  ["独自旅行的路上，我很享受这份自由。", "独自旅行", "一个人出游"],
  ["睡前做了十分钟冥想，心情慢慢平静下来。", "冥想", "闭眼专注于呼吸"],
  [
    "毕业典礼上，老师说我进步了，我很开心。",
    "毕业典礼",
    "在离校仪式上受到表扬",
  ],
  ["上课时被突然点名回答，我有些害怕。", "点名回答", "课堂上被叫起来答题"],
  ["昨晚和同事一起庆祝新店开张，拍了合照。", "新店开张", "商铺开业聚会"],
];
const rows = fixtures.map(([text], id) => ({
  id: String(id),
  date: T.iso(T.day("2026-11-30") - id),
  text,
  tags: E.infer(text),
}));
const graph = T.graph(rows),
  labels = graph.nodes.map((n) => n.label);
const tests = fixtures
  .flatMap(([, term, phrase], id) => [
    { q: term, id, group: "literal" },
    { q: phrase, id, group: "paraphrase" },
  ])
  .concat(
    ["宠物猫做绝育", "修理摩托车", "申请护照", "暴雨取消航班"].map((q) => ({
      q,
      id: -1,
      group: "absent",
    })),
  );
async function post(url, payload) {
  const r = await fetch(origin + url, {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(190000),
  });
  assert.equal(r.status, 200, url + " " + r.status);
  return r.json();
}
function report(keys) {
  for (const group of ["literal", "paraphrase", "absent"]) {
    const part = tests.filter((t) => t.group === group);
    console.log(
      group,
      part.length,
      "top1,top4,empty",
      Object.fromEntries(
        keys.map((k) => [
          k,
          [
            part.filter((t) => t[k][0] === t.id).length,
            part.filter((t) => t[k].slice(0, 4).includes(t.id)).length,
            part.filter((t) => !t[k].length).length,
          ],
        ]),
      ),
    );
  }
}
(async () => {
  assert.equal(
    (await (await fetch(origin + "/providers")).json()).compatible,
    null,
  );
  for (const embedding of ["nomic-embed-text", "bge-m3"])
    for (const t of tests) {
      const { vectors } = await post("/vectors", {
        embedding,
        texts: [t.q, ...rows.map((r) => r.text)],
      });
      assert.equal(vectors.length, rows.length + 1);
      const scores = rows
        .map((r, i) => [r.id, E.cosine(vectors[0], vectors[i + 1])])
        .sort((a, b) => b[1] - a[1]);
      if (embedding === "bge-m3") {
        t.bge = scores.map(([id]) => Number(id));
        t.bw = new Map(scores.filter(([, v]) => v > 0.4));
        t.offBge = t.rank([], t.bw);
        continue;
      }
      t.knn = scores.map(([id]) => Number(id));
      t.w = new Map(scores.filter(([, v]) => v > 0.55));
      t.rank = (matches, weights) =>
        M.retrieve(t.q, rows, graph.edges, matches, weights).map((h) =>
          Number(h.row.id),
        );
      t.base = t.rank([]);
      t.boost = t.rank([], t.w);
    }
  report(["base", "knn", "boost", "bge", "offBge"]);
  for (const t of tests) {
    const { matches } = await post("/analyze", {
      labels,
      question: t.q,
      provider: "ollama",
    });
    const keep = matches.filter((m) => labels.includes(m));
    t.ai = t.rank(keep);
    t.nomic = t.rank(keep, t.w);
    t.rerank = t.rank(keep, t.bw);
    const hits = M.retrieve(t.q, rows, graph.edges, keep, t.bw);
    t.full = (
      await M.corroborate(t.q, rows, hits, t.bw, (x) =>
        post("/analyze", { ...x, provider: "ollama" }),
      )
    ).map((h) => Number(h.row.id));
  }
  report(["ai", "nomic", "rerank", "full"]);
  console.log(
    "corrected",
    tests.filter((t) => t.full[0] === t.id && t.ai[0] !== t.id).map((t) => t.q),
  );
  console.log(
    "regressed",
    tests.filter((t) => t.full[0] !== t.id && t.ai[0] === t.id).map((t) => t.q),
  );
  console.log(
    "missed",
    tests.filter((t) => t.id >= 0 && t.full[0] !== t.id).map((t) => t.q),
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
