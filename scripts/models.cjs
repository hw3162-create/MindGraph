// Synthetic fixtures only. This child never inherits a remote model destination or key.
const { spawn } = require("node:child_process"),
  assert = require("node:assert/strict"),
  E = require("../engine.js");
const origin = "http://127.0.0.1:5195";
const child = spawn(process.execPath, ["server.mjs"], {
  env: {
    ...process.env,
    MINDGRAPH_PORT: "5195",
    MINDGRAPH_CONTAINER: "0",
    MINDGRAPH_CHAT_URL: "http://127.0.0.1:11434/v1/chat/completions",
    MINDGRAPH_MODEL: "qwen3.5:9b",
    MINDGRAPH_API_KEY: "",
  },
});
async function post(path, body) {
  const r = await fetch(origin + path, {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(185000),
  });
  assert.equal(r.status, 200, path + " " + r.status);
  return r;
}
async function run() {
  const status = await (await fetch(origin + "/status")).json();
  console.log(status);
  const provider = "compatible";
  const { tags } = await (
    await post("/analyze", { provider, text: "明天考试，我感到紧张。" })
  ).json();
  assert.ok(tags.length);
  E.validateTags(tags, "明天考试，我感到紧张。");
  const answer = await (
    await post("/conversation", {
      provider,
      question: "我今天去散步了。请问我一个简短的问题。",
    })
  ).text();
  assert.ok(answer.trim());
  console.log(
    "Local compatible JSON + streamed text OK",
    tags.length,
    answer.length,
  );
  const cases = [
    ["明天要在全组面前演示，我有点紧张。", "公开发言", 0],
    ["夜里翻来覆去，直到凌晨三点才睡着。", "失眠", 1],
    ["周末我和姐姐沿着河岸慢慢走了一圈。", "与家人散步", 2],
    ["收到录取通知，我开心地跳起来了。", "好消息", 3],
    ["今天加班到很晚，回家后很疲惫。", "加班", 4],
    ["午休时在公园跑步，回来后放松了。", "跑步", 5],
  ];
  let exact = 0,
    top = 0;
  for (const [, q, id] of cases) {
    const { vectors } = await (
      await post("/vectors", { texts: [q, ...cases.map((x) => x[0])] })
    ).json();
    const scores = vectors.slice(1).map((v) => E.cosine(v, vectors[0]));
    const best = scores.indexOf(Math.max(...scores));
    if (best === id) top++;
    if (
      cases[id][0].includes(q) &&
      cases.filter((x) => x[0].includes(q)).length === 1
    )
      exact++;
    console.log({ q, id, best, score: scores[best].toFixed(3) });
  }
  console.log({ cases: cases.length, exact, top });
}
(async () => {
  try {
    await new Promise((resolve, reject) => {
      child.stdout.once("data", resolve);
      child.once("exit", () => reject(Error("Test server unavailable")));
      child.once("error", reject);
    });
    await run();
  } finally {
    child.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
