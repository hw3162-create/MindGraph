// Pure import and weekly evidence functions are shared with the CLI tests.
const Studio = (() => {
  function fromFile(filename, source) {
    const clean = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    if (/\.json$/i.test(filename)) {
      const parsed = JSON.parse(clean),
        list = Array.isArray(parsed) ? parsed : [parsed],
        parts = [];
      for (const conversation of list) {
        const { mapping, current_node } = conversation,
          seen = new Set(),
          thread = [];
        let id = current_node;
        if (!mapping || typeof id !== "string")
          throw Error("请选择 ChatGPT 导出的 conversations.json");
        while (id) {
          if (seen.has(id) || !Object.hasOwn(mapping, id))
            throw Error("对话路径不完整");
          seen.add(id);
          const node = mapping[id],
            msg = node.message;
          if (
            msg?.author?.role === "user" &&
            msg.content?.content_type === "text" &&
            Array.isArray(msg.content.parts) &&
            !msg.metadata?.is_visually_hidden_from_conversation
          ) {
            const body = msg.content.parts
              .filter((x) => typeof x === "string")
              .join("\n")
              .trim();
            const stamp = msg.create_time;
            if (body)
              thread.push(
                (Number.isFinite(stamp)
                  ? "@" +
                    new Date(stamp * 1000).toISOString().slice(0, 10) +
                    "\n"
                  : "") + body.replace(/\n---(?=\n|$)/g, "\n—"),
              );
          }
          id = node.parent;
        }
        parts.push(...thread.reverse());
      }
      if (!parts.length) throw Error("没有可导入的用户文字");
      return parts;
    }
    if (!/\.(txt|md|markdown)$/i.test(filename)) throw Error("文件类型不支持");
    const meta = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(clean);
    const stamp =
      meta?.[1].match(
        /^(?:date|created|created_at):\s*["']?(\d{4}-\d{2}-\d{2})/im,
      )?.[1] || filename.slice(0, 10);
    const body = clean.slice(meta?.[0].length || 0).trim();
    if (!body) throw Error("文件内容为空");
    return [
      (/^\d{4}-\d\d-\d\d$/.test(stamp) &&
      new Date(stamp + "T00:00:00Z").getTime() >= -62167219200000 &&
      new Date(stamp).toISOString().slice(0, 10) === stamp
        ? "@" + stamp + "\n"
        : "") + body,
    ];
  }
  function week(d, end, timeline) {
    const from = timeline.iso(timeline.day(end) - 6),
      pool = d.noMemory ? [] : d.rows.filter((r) => !r.excluded);
    const rows = timeline.range(pool, from, end),
      past = timeline.range(
        pool,
        timeline.iso(timeline.day(end) - 13),
        timeline.iso(timeline.day(end) - 7),
      );
    const graph = timeline.graph(rows, d.edits),
      topic = graph.nodes.find((n) => n.type === 0) || graph.nodes[0];
    const pair = graph.edges.find(
      (e) => e.count >= 2 && e.pair.includes(topic?.label),
    );
    const refs = pair?.refs || topic?.refs || [];
    const text = pair
      ? "「" +
        pair.pair.join("」和「") +
        "」在 " +
        refs.length +
        " 篇里一起出现。"
      : topic
        ? "有 " + refs.length + " 篇提到了「" + topic.label + "」。"
        : "这周没有带标签的记录。";
    return {
      from,
      end,
      rows,
      past,
      topic,
      pair,
      refs,
      text,
      days: new Set(rows.map((r) => r.date)).size,
    };
  }
  return { fromFile, week };
})();
if (typeof module !== "undefined") module.exports = Studio;
function mirror(end = iso(lastDay)) {
  const w = Studio.week(data, end, Timeline);
  const summary =
    w.from +
    " — " +
    end +
    " · " +
    w.days +
    " 天有记录，本周 " +
    w.rows.length +
    " 篇，上周 " +
    w.past.length +
    " 篇。";
  modal(
    "心灵镜像",
    `<div class="row"><label>周报截至 <input id="weekEnd" type="date" value="${end}"></label><button id="thisWeek">今天</button></div>
 <article class="reflection"><small>${summary}</small><h2>${esc(w.text)}</h2>
 <p>${data.noMemory ? "长期记忆已关闭。" : w.refs.length ? "这是记录里的共现或提及次数，不能据此判断因果。哪些细节值得再想想？" : "切换日期或给日记加上标签后再试。"}</p></article>
 ${
   w.refs.length
     ? `<details><summary>查看 ${w.refs.length} 篇依据</summary>${refs(w.refs)}</details>
 <label>我的观察<textarea id="reflection" rows="4">${esc(w.text)}</textarea></label>
 <div class="actions"><button id="inspire" ${ai ? "" : "disabled"}>AI 追问</button><button id="accept" class="primary">确认并存为反思</button><button onclick="dlg.close()">跳过</button><button id="weekFile">下载周报</button></div>
 <p role="status" id="inquiry"></p><small>仅使用允许检索的日记。AI 追问只发送本周统计和主题。下载文件为明文。</small>`
     : ""
 }`,
  );
  $("#weekEnd").onchange = (e) => {
    if (Engine.dateOK(e.target.value)) mirror(e.target.value);
  };
  $("#thisWeek").onclick = () => mirror(today());
  if (!w.refs.length) return;
  const input = $("#reflection"),
    out = $("#inquiry");
  $("#accept").onclick = () => {
    if (!input.value.trim()) return;
    data.memories.unshift({
      id: Engine.uid(),
      kind: "反思",
      date: end,
      text: input.value.trim(),
      sources: w.refs.map((r) => r.id),
      confirmed: true,
    });
    if (save()) {
      dlg.close();
      toast("已加入重点记忆");
    }
  };
  $("#inspire").onclick = async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    out.textContent = "…";
    try {
      const { answer } = await model({
        question:
          "仅基于统计 [1] 提出一个开放的反思问题。标明 [1]，不要猜测动机或因果。",
        rows: [{ id: 1, text: w.text + " 本周共 " + w.rows.length + " 篇。" }],
      });
      if (!Engine.validCitations(answer, 1)) throw Error();
      out.textContent = answer;
    } catch {
      out.textContent = "无法核实引文，请直接查看本周原文。";
    } finally {
      btn.disabled = false;
    }
  };
  $("#weekFile").onclick = () => {
    if (confirm("确认下载包含本周观察和来源日期的明文文件？"))
      download(
        new Blob(
          [
            [
              "# MindGraph",
              summary,
              w.text,
              input.value,
              "来源日期",
              ...w.refs.map((r) => r.date),
            ].join("\n\n"),
          ],
          { type: "text/markdown" },
        ),
        "MindGraph-" + end + ".md",
      );
  };
}
