const nativeJournal = window.mindGraphDesktop
  ? window.chrome.webview.hostObjects.sync.journal
  : null;
function getSpace(name) {
  return nativeJournal
    ? nativeJournal.Read(name) || null
    : localStorage.getItem(name);
}
function putSpace(name, body, erase = false) {
  if (!nativeJournal) return localStorage.setItem(name, body);
  const result = nativeJournal.Write(name, body, erase);
  if (result === "backup-failed")
    alert("日记已保存，自动备份未更新。请检查磁盘空间并手动导出。");
  else if (result !== "ok") throw Error("保存失败");
}
const $ = (s) => document.querySelector(s),
  dlg = $("dialog"),
  svg = $("#map");
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const types = Engine.kinds,
  colors = [
    "#859888",
    "#B97862",
    "#9187a4",
    "#bd9370",
    "#638c89",
    "#8697a5",
    "#aa7f82",
    "#858660",
  ];
const words = [
  "焦虑 紧张 快乐 开心 平静 放松 难过 愤怒 失落 疲惫 孤独 害怕 压力 委屈 担心 烦躁 安心",
  "项目汇报 开会 加班 争吵 面试 考试 工作 分手 旅行 上课 截止日期",
  "自我怀疑 完美主义 不够好 怕出错 害怕失败",
  "被认可 安全感 陪伴 休息 理解 支持 自由",
  "拖延 熬夜 散步 冥想 跑步 回避 失眠 反复检查 读书 运动",
].map((x) => x.split(" "));
function extract(text) {
  const tags = [];
  words.forEach((list, i) =>
    list.forEach((w) => {
      if (text.includes(w)) tags.push([w, i]);
    }),
  );
  return tags.length ? tags.slice(0, 10) : [[text.trim().slice(0, 6), 1]];
}
const samples = [
  "项目汇报之前，我把幻灯片反复检查了三遍。感到焦虑，也很希望自己的努力能被认可。",
  "今晚又在加班。完美主义让我迟迟交不了稿，越想越焦虑。",
  "项目汇报结束后，我开始自我怀疑。我真的很在意能不能被认可。",
  "一想到明天要开会就焦虑，拖延到半夜才开始写，最后又熬夜了。",
  "午后去河边散步，终于感觉平静了些。想给自己更多休息的时间。",
  "准备项目汇报时又开始焦虑，下楼散步回来，心里慢慢平静了。",
  "加班回来还在反复检查邮件。焦虑的时候，我好像更容易陷入自我怀疑。",
  "开会之前我总想把每个细节都做好。完美主义和拖延今天一起出现了。",
].map((text, i) => ({
  text,
  date: "2026-12-" + String(12 - i).padStart(2, "0"),
  tags: extract(text),
}));
let demo = localStorage.mgMode !== "mine",
  ai = false,
  data,
  nodes,
  edges,
  sel = "",
  zoom = 1,
  dx = 0,
  dy = 0,
  filter = -1;
let storageKey, saved;
function build() {
  data.rows.sort((a, b) => b.date.localeCompare(a.date));
  shown = Timeline.range(data.rows, ...boundsForDate());
  ({ nodes, edges } = Timeline.graph(shown, data.edits));
  if (!nodes.some((n) => n.label === sel)) sel = nodes[0]?.label;
  $("#mode").textContent = temporary
    ? "无痕空间 ▾"
    : demo
      ? storageKey === "mgSeries"
        ? "示例 · 90 天 ▾"
        : "示例空间 ▾"
      : "我的空间 ▾";
  $("#stats").textContent = english
    ? nodes.length +
      " topics · " +
      edges.length +
      " links · " +
      shown.length +
      " entries"
    : nodes.length +
      " 个节点　" +
      edges.length +
      " 条关联　" +
      shown.length +
      " 篇日记";
  renderTime();
  layout();
  detail();
}
function pick(i) {
  if (!nodes[i]) return;
  stop();
  sel = nodes[i].label;
  marked.clear();
  draw();
  detail();
  $("aside").scrollTop = 0;
}
function refs(rows) {
  return rows
    .map(
      (r) =>
        `<div class="box"><small>${esc(r.date)}</small><br>${esc(r.text)}</div>`,
    )
    .join("");
}
function detail() {
  const n = nodes.find((n) => n.label === sel),
    panel = $("aside");
  if (!n) {
    panel.innerHTML =
      '<h2>从今天开始</h2><p>当前时段没有记录，可调整日期或写日记。</p><button onclick="compose()">写第一篇日记</button>';
    return;
  }
  const links = edges.filter((e) => e.pair.includes(sel));
  panel.innerHTML =
    `<div class="bar"><small>节点详情</small><span class="tag">${types[n.type]}</span></div><h1>${esc(sel)}</h1>
 <div class="muted">${english ? n.refs.length + " entries · Latest" : "出现于 " + n.refs.length + " 篇日记 · 最近"} ${n.refs[0].date}</div>
 ${trend(n)}
 <h3>原文片段</h3>${refs(n.refs.slice(0, 1))}
 <button class="flat" onclick="historyView(true)">查看全部相关日记 ↗</button>
 <h3>${tr("相关节点", "Connections")} · ${links.length}</h3><small>虚线代表同篇共现，确认后变为实线。</small>` +
    links
      .map((e) => {
        const other = e.pair.find((x) => x !== sel),
          i = nodes.findIndex((n) => n.label === other),
          j = edges.indexOf(e);
        return `<div class="line"><div class="bar"><button class="flat" onclick="pick(${i})"><i class="key" style="--c:${colors[nodes[i].type]}"></i>${esc(other)}</button><small>${e.count} 篇</small></div><div class="bar"><small>${esc(e.kind ? (e.direction || e.pair).join(" → ") + " · " + e.kind + " " + (e.note || "") : e.note || "同篇出现")}</small><div><button onclick="edit(${j},0)">${e.ok ? "✓ 已确认" : "确认"}</button> <button onclick="edit(${j},1)">修改</button> <button onclick="edit(${j},2)">删除</button></div></div></div>`;
      })
      .join("");
}
function edit(i, action) {
  stop();
  const e = edges[i],
    v = data.edits[e.key] || {};
  if (action === 0) v.ok = !v.ok;
  if (action === 1) {
    const kind = prompt(
      "输入关联序号（按下列方向）。仅确认有依据的关联。\n" +
        e.pair.join(" → ") +
        "\n" +
        Engine.relations.map((s, i) => i + " " + s).join("\n"),
      String(Math.max(0, Engine.relations.indexOf(v.kind))),
    );
    if (kind === null || !/^\d$/.test(kind) || !Engine.relations[kind]) return;
    const s = prompt(
      "关联备注。方向性关联须由你确认，确认后变为实线。",
      v.note || "",
    );
    if (s === null) return;
    v.kind = Engine.relations[kind];
    v.note = s.slice(0, 60);
    v.ok = true;
  }
  if (action === 2) {
    if (!confirm("隐藏这对节点的关联？可在空间设置恢复。")) return;
    v.hidden = true;
  }
  if (action !== 2) {
    v.log ??= [];
    v.log.push({
      date: new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10),
      ok: v.ok,
    });
  }
  data.edits[e.key] = v;
  save();
}
function modal(title, html) {
  $("#editor")?.flushDraft?.();
  dlg.classList.remove("writing");
  dlg.oncancel = null;
  abortChat();
  stop();
  const routes = {
    今天: "今天",
    全部日记: "日记",
    重点记忆: "日记",
    "3D 心理宇宙": "心理图谱",
    人生时间线: "人生时间线",
    心灵镜像: "回顾",
    模式洞察: "回顾",
    年度报告: "回顾",
    历史问答: "AI 助手",
  };
  const route = Object.hasOwn(routes, title) ? routes[title] : null;
  const page = !!route;
  if (dlg.open && dlg.classList.contains("page") !== page) dlg.close();
  dlg.classList.toggle("page", page);
  dlg.classList.toggle("wide", page);
  dlg.dataset.surface = route ? title : "";
  document.body.dataset.page = route || "";
  updateRoute();
  $("#title").textContent = route && route !== "心理图谱" ? route : title;
  const tabs = {
    日记: [
      ["全部日记", "historyView()"],
      ["重点记忆", "memories()"],
    ],
    回顾: [
      ["心灵镜像", "mirror()"],
      ["模式洞察", "patterns()"],
      ["年度报告", "yearBook()"],
    ],
    心理图谱: [
      ["心理图谱", "view('network')"],
      ["3D 心理宇宙", "cosmos()"],
    ],
  }[route];
  const switcher = tabs
    ? `<div class="pageTabs">${tabs.map(([name, action]) => `<button onclick="${action}" ${title === name ? 'aria-current="page"' : ""}>${name}</button>`).join("")}</div>`
    : "";
  $("#body").innerHTML = switcher + html;
  if (!dlg.open) {
    if (page) dlg.show();
    else dlg.showModal();
  }
  dlg.scrollTop = 0;
}
function updateRoute() {
  const route = document.body.dataset.page || "心理图谱";
  for (const b of document.querySelectorAll("nav [data-route]")) {
    if (b.dataset.route === route) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  }
  $("#pageName").textContent =
    route === "心理图谱" && kind === "time" && !document.body.dataset.page
      ? "时间演化"
      : route;
  $("main").inert = $("aside").inert = !!document.body.dataset.page;
}
