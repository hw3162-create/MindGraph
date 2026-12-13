function patterns() {
  const end = iso(lastDay),
    start = iso(Math.max(firstDay, lastDay - 29));
  modal(
    "模式洞察",
    `<form class="row"><input type="date" required aria-label="起始日期" value="${start}"> 至 <input type="date" required aria-label="结束日期" value="${end}"><button>更新</button><button type="button" id="weekly">最近一周</button></form><div id="dash"></div>`,
  );
  const f = $("form"),
    out = $("#dash");
  function render() {
    const a = f.elements[0].value,
      b = f.elements[1].value;
    if (!a || !b || a > b) return (out.textContent = "请检查日期");
    const length = day(b) - day(a) + 1,
      rows = Timeline.range(data.rows, a, b),
      prev = Timeline.range(data.rows, iso(day(a) - length), iso(day(a) - 1));
    const days = new Set(rows.map((r) => r.date)).size;
    const graph = Timeline.graph(rows, data.edits),
      sources = [];
    const bar = (label, list) =>
      `<button class="metric" data-source="${sources.push(list) - 1}" title="${esc(label)} · ${list.length} 篇"><span>${esc(label)}</span><i style="width:${(100 * list.length) / rows.length}%"></i><b>${list.length}</b></button>`;
    const group = (title, arr) =>
      `<h3>${title}</h3>${arr.map(([label, list]) => bar(label, list)).join("") || "<small>记录不足</small>"}`;
    const emotions = graph.nodes.filter((n) => n.type === 0);
    const count = (arr, t) =>
      arr.filter((r) => r.tags.some((x) => x[0] === t)).length;
    const heat = Timeline.calendar(rows, a, b);
    const labels = new Map(graph.nodes.map((n) => [n.label, n.type]));
    const pairs = (t) =>
      graph.edges
        .filter(
          (e) =>
            e.pair.some((l) => labels.get(l) === 0) &&
            e.pair.some((l) => labels.get(l) === t),
        )
        .slice(0, 8)
        .map((e) => [e.pair.join(" × "), e.refs]);
    out.innerHTML = `<article class="entry"><b>本期 ${rows.length} 篇　上期 ${prev.length} 篇</b><p>${length} 天中有 ${days} 天留下了记录。${days < 3 ? "样本较少。" : ""}空白不表示心情改善。</p></article>`;
    if (!rows.length) {
      out.innerHTML += "<p>这段时间尚无记录。</p>";
      return;
    }
    const change = Timeline.compare(prev, rows, data.edits)[1]
      .filter((x) => x.change !== 0)
      .slice(0, 8);
    const self = rows.filter((r) => r.check?.some(Boolean)),
      machine = rows.filter((r) =>
        r.entities.some((e) => e.source === "AI 建议"),
      );
    out.innerHTML += `<p class="muted">柱长表示占本期全部记录的比例，右侧为篇数。箭头前为上期篇数。点击查阅原文。共现不代表因果。</p>
 ${group("来源 · 可重叠", [
   ["用户自评", self],
   ["经核对的 AI 标签", machine],
 ])}
 <h3>情绪日历 · 全部 ${length} 天</h3>
 <small>${heat[0].width === 1 ? "按日显示，颜色深浅代表有情绪标签的篇数。" : "每格最多 " + heat[0].width + " 天，显示有情绪标签的篇数 / 总篇数。"}点击查看对应原文。</small>
 <div class="heat ${heat[0].width > 1 ? "grouped" : ""}">${heat
   .map(({ from, to, width, entries: r, total }) => {
     const label =
       (from === to ? from : from + " 至 " + to) +
       " · " +
       r.length +
       " / " +
       total +
       " 篇含情绪标签";
     const strength =
       width === 1
         ? Math.min(85, 32 + 12 * r.length)
         : Math.round(20 + (65 * r.length) / Math.max(1, total));
     return `<button title="${label}" aria-label="${label}" data-source="${sources.push(r) - 1}" style="--alpha:${r.length ? strength : 4}%" ${r.length ? "" : "disabled"}>${width === 1 ? from.slice(-2) : from + "<br>" + r.length + "/" + total}</button>`;
   })
   .join("")}</div>
 ${group(
   "情绪趋势 · 上期 → 本期",
   emotions.map((n) => [n.label + " " + count(prev, n.label) + " →", n.refs]),
 )}
 ${group(
   "重复主题",
   graph.nodes
     .filter((n) => n.refs.length > 1)
     .slice(0, 6)
     .map((n) => [n.label, n.refs]),
 )}
 ${group("事件与情绪", pairs(1))}${group("行为与情绪", pairs(4))}
 ${group(
   "需求分布",
   graph.nodes.filter((n) => n.type === 3).map((n) => [n.label, n.refs]),
 )}
 <h3>关联变化 · 上期 → 本期</h3>${change.map((x) => `<button class="line flat" data-source="${sources.push([...x.left, ...x.right]) - 1}" title="查看两期原文">${esc(x.label)} · ${x.left.length}/${prev.length} → ${x.right.length}/${rows.length}</button>`).join("") || "暂无变化"}
 <h3>截至 ${b} 的一周</h3><button id="summary">生成每周观察</button> <button onclick="mirror(\'${b}\')">打开心灵镜像</button><div id="week"></div><div id="drawer"></div>`;
    out.querySelector("#summary").onclick = async () => {
      const target = $("#week"),
        w = Timeline.range(Engine.allowed(data, data.rows), iso(day(b) - 6), b);
      if (!w.length) {
        target.textContent = "记忆已关闭或本周没有可检索记录";
        return;
      }
      const stats = Timeline.graph(w, data.edits).nodes.slice(0, 5);
      target.innerHTML =
        stats
          .map((n, i) => bar("[" + (i + 1) + "] " + n.label, n.refs))
          .join("") +
        "<p>共 " +
        w.length +
        " 篇可检索记录，以上为篇数统计。</p>";
      const p = target.querySelector("p");
      if (ai && stats.length)
        try {
          const { answer } = await model({
            question:
              "简要总结这周记录中的主题。使用编号引用，不推断心理状态。",
            rows: stats.map((n, i) => ({
              id: i + 1,
              text:
                n.label + " 出现于 " + n.refs.length + "/" + w.length + " 篇",
            })),
          });
          if (!Engine.validCitations(answer, stats.length)) throw Error();
          p.textContent = answer;
        } catch {
          p.textContent = "模型或引用不可用，请核对统计。";
        }
    };
    out.onclick = (e) => {
      const btn = e.target.closest("[data-source]");
      if (!btn) return;
      const box = $("#drawer");
      box.innerHTML =
        "<h3>原始记录</h3>" +
        (refs(sources[btn.dataset.source]) || "当日未提取情绪");
      box.scrollIntoView({ block: "start" });
    };
  }
  f.onsubmit = (e) => {
    e.preventDefault();
    render();
  };
  $("#weekly").onclick = () => {
    f.elements[0].value = iso(day(lastDay ? iso(lastDay) : today()) - 6);
    f.elements[1].value = end;
    render();
  };
  render();
}
