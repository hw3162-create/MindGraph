// Fixed synthetic cases, no user input or personal data.
const E = require("../engine");
const cases = [];
const terms = ["焦虑", "平静", "紧张", "失落", "开心", "疲惫", "不安"];
for (const [i, a] of terms.entries()) {
  const b = terms[(i + 1) % terms.length];
  cases.push(
    ["肯定", `我今天感到${a}。`, [a]],
    ["否定", `今天我并不${a}。`, []],
    ["反讽", `“真${a}啊”，我说的是反话。`, []],
    ["引语", `旁边的人说：“我很${a}。”`, []],
    ["时序", `昨天我感到${a}，今天变得${b}。`, [a, b]],
    ["多人物", `甲说自己${a}，我感到${b}。`, [b]],
    ["不确定", `我不确定是不是${a}。`, []],
    ["同义变化", `从${a}变成${b}之后，心境不同了。`, [a, b]],
  );
}
// Fixed paraphrases separate from the generated regression templates.
if (process.argv.includes("--holdout"))
  cases.splice(
    0,
    cases.length,
    ["叙述", "刚进教室时手心出汗，我确实有些紧张。", ["紧张"]],
    ["过去", "那几天我疲惫得连饭也不想做。", ["疲惫"]],
    ["转述", "同事昨天很难过，我在一旁听。", []],
    ["引语", "她说「这次我很开心」，我点了点头。", []],
    ["否认", "其实我一点也不害怕。", []],
    ["变化", "刚开始有点心慌，写完以后很平静。", ["心慌", "平静"]],
    ["不确定", "是压力还是咖啡让我睡不着？", []],
    ["对比", "我没有生气，只觉得委屈。", ["委屈"]],
    ["混合", "终于拿到结果，我既开心又失落。", ["开心", "失落"]],
    ["标题", "今天读了《焦虑的时代》。", []],
    ["假设", "假如明天我感到孤独，就出去走走。", []],
    ["日常", "今天在家里换了一盏灯。", []],
  );
async function run() {
  let tp = 0,
    fp = 0,
    fn = 0,
    unsupported = 0,
    exact = 0,
    failed = 0,
    relations = 0,
    invalid = 0;
  for (const [kind, text, wanted] of cases) {
    let tags = E.infer(text);
    if (process.argv.includes("--model")) {
      try {
        const res = await fetch("http://127.0.0.1:5187/analyze", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://127.0.0.1:5187",
          },
          body: JSON.stringify({ text }),
        });
        tags = (await res.json()).tags;
        for (const [name] of tags) if (!text.includes(name)) unsupported++;
        E.validateTags(tags, text);
        if (process.argv.includes("--resolve")) tags = E.resolve(text, tags);
      } catch {
        failed++;
        tags = [];
      }
    }
    const actual = tags.filter((t) => t[1] === 0).map((t) => t[0]);
    tp += actual.filter((t) => wanted.includes(t)).length;
    fp += actual.filter((t) => !wanted.includes(t)).length;
    fn += wanted.filter((t) => !actual.includes(t)).length;
    if (
      actual.length === wanted.length &&
      actual.every((t) => wanted.includes(t))
    )
      exact++;
  }
  for (const a of terms)
    for (const [mid, k] of [
      ["导致", 3],
      ["缓解", 4],
      ["之后", 1],
    ]) {
      const text = "散步" + mid + a,
        r = { id: E.uid(), text, tags: E.infer(text) };
      r.entities = E.entities(r);
      for (const rel of E.proposals(r)) {
        relations++;
        try {
          E.checkRelation(rel, r);
          if (E.relations[k] !== rel.kind) invalid++;
        } catch {
          invalid++;
        }
      }
    }
  console.log({
    cases: cases.length,
    exact,
    tp,
    fp,
    fn,
    unsupported,
    failed,
    relations,
    invalid,
  });
}
run();
