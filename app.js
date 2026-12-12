const $ = (s) => document.querySelector(s),
  dlg = $("dialog"),
  svg = $("#map");
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const types = ["情绪", "事件", "想法", "需求", "行为"],
  colors = ["#8461db", "#468ae1", "#de8450", "#d75c92", "#239e91"];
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
function load() {
  data = JSON.parse(localStorage[demo ? "mgDemo" : "mgMine"] || "null") || {
    rows: demo ? samples : [],
    edits: {},
  };
  sel = "";
  reset();
  build();
}
function save() {
  try {
    localStorage[demo ? "mgDemo" : "mgMine"] = JSON.stringify(data);
  } catch {
    alert("存储空间不足，修改未保存。");
    load();
    return false;
  }
  build();
  return true;
}
function build() {
  const ns = new Map(),
    es = new Map();
  data.rows.sort((a, b) => b.date.localeCompare(a.date));
  for (const row of data.rows) {
    for (const [label, type] of row.tags) {
      if (!ns.has(label)) ns.set(label, { label, type, refs: [] });
      ns.get(label).refs.push(row);
    }
    for (let i = 0; i < row.tags.length; i++)
      for (let j = i + 1; j < row.tags.length; j++) {
        const pair = [row.tags[i][0], row.tags[j][0]].sort(),
          key = JSON.stringify(pair);
        const edit = data.edits[key];
        if (edit?.hidden) continue;
        if (!es.has(key)) es.set(key, { pair, key, ...edit, count: 0 });
        es.get(key).count++;
      }
  }
  nodes = [...ns.values()].sort((a, b) => b.refs.length - a.refs.length);
  edges = [...es.values()].sort((a, b) => b.count - a.count);
  if (!ns.has(sel)) sel = nodes[0]?.label;
  $("#mode").textContent = demo ? "示例空间 ▾" : "我的空间 ▾";
  $("#stats").textContent =
    nodes.length +
    " 个节点  ·  " +
    edges.length +
    " 条关联  ·  " +
    data.rows.length +
    " 篇日记";
  draw();
  detail();
}
function draw() {
  if (!nodes) return;
  const w = svg.clientWidth,
    h = svg.clientHeight;
  const size = Math.min(w / 900, (h - 120) / 610) * zoom;
  const positions = new Map();
  let circles = "",
    lines = "";
  nodes.forEach(({ label, type, refs }, i) => {
    let ring = 0,
      k = i - 1;
    while (k >= 6 * (ring + 1)) k -= 6 * ++ring;
    const angle =
      (2 * Math.PI * k) /
        Math.min(6 * (ring + 1), nodes.length - 1 - 3 * ring * (ring + 1)) +
      0.28 +
      ring * 0.38;
    const x = i ? Math.cos(angle) * (ring + 1) * 187 : 0,
      y = i ? Math.sin(angle) * (ring + 1) * 124 : 0;
    const r = i ? 36 + Math.min(14, refs.length * 4) : 62,
      c = colors[type],
      on = label === sel;
    const visible =
      (filter < 0 || filter === type) &&
      label.includes($("#search").value.trim());
    positions.set(label, { x, y, visible });
    circles += `<g transform="translate(${x} ${y})" role="button" tabindex="0" opacity="${visible ? 1 : 0.1}" onclick="pick(${i})" onkeydown="if(event.key==='Enter')pick(${i})">
  ${on ? `<circle r="${r + 13}" fill="${c}16" stroke="${c}" stroke-dasharray="3 5"/><circle r="${r + 6}" fill="white" stroke="${c}"/>` : ""}
  <circle r="${r}" stroke="${c}" stroke-width="1.5" fill="${on ? c : "#fff"}"/><circle r="${r}" fill="${c}20"/>
  <text text-anchor="middle" fill="${on ? "white" : "#262b47"}" y="5" font-weight="600" font-size="${Math.min(i ? 16 : 21, (1.8 * r) / label.length)}">${esc(label)}</text></g>`;
  });
  edges.forEach(({ pair, ok, count }) => {
    const [a, b] = pair.map((l) => positions.get(l)),
      focus = pair.includes(sel);
    lines += `<path d="M${a.x} ${a.y} Q${(a.x + b.x) / 2 + 23} ${(a.y + b.y) / 2 - 20} ${b.x} ${b.y}" fill="none" stroke="${focus ? "#9884db" : "#bdc5db"}" opacity="${a.visible && b.visible ? 0.84 : 0.08}" stroke-width="${Math.min(4, count + 0.6)}" stroke-dasharray="${ok ? "none" : "6 5"}"/>`;
  });
  svg.innerHTML = `<g transform="translate(${w / 2 + dx} ${h / 2 + dy + 7}) scale(${size})">${lines + circles}</g>`;
  $("#pct").textContent = Math.round(size * 100) + "%";
  $("#legend").innerHTML = types
    .map(
      (t, i) =>
        `<button class="flat ${filter === i ? "active" : ""}" onclick="filter=filter===${i}?-1:${i};draw()"><i class="key" style="--c:${colors[i]}"></i>${t}</button>`,
    )
    .join("");
}
function reset() {
  dx = dy = 0;
  zoom = 1;
  filter = -1;
  $("#search").value = "";
  draw();
}
function scale(v) {
  zoom = Math.max(0.2, Math.min(6, zoom * v));
  draw();
}
let drag;
svg.onpointerdown = (e) => {
  if (!e.target.closest("[role]")) {
    drag = [e.clientX - dx, e.clientY - dy];
    svg.setPointerCapture(e.pointerId);
  }
};
svg.onpointermove = (e) => {
  if (drag) {
    dx = e.clientX - drag[0];
    dy = e.clientY - drag[1];
    draw();
  }
};
svg.onlostpointercapture = () => (drag = null);
svg.onwheel = (e) => {
  e.preventDefault();
  scale(e.deltaY > 0 ? 0.9 : 1.1);
};
window.onresize = draw;
function pick(i) {
  sel = nodes[i].label;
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
      '<h2>从今天开始</h2><p>写下发生的事和当时的感受。</p><button onclick="compose()">写第一篇日记</button>';
    return;
  }
  const links = edges.filter((e) => e.pair.includes(sel));
  panel.innerHTML =
    `<div class="bar"><small>节点详情</small><span class="tag">${types[n.type]}</span></div><h1>${esc(sel)}</h1>
 <div class="muted">出现于 ${n.refs.length} 篇日记 · 最近 ${n.refs[0].date}</div>
 <h3>原文片段</h3>${refs(n.refs.slice(0, 1))}
 <button class="flat" onclick="historyView(true)">查看全部相关日记 ↗</button>
 <h3>相关节点 · ${links.length}</h3><small>虚线代表同篇共现，确认后变为实线。</small>` +
    links
      .map((e) => {
        const other = e.pair.find((x) => x !== sel),
          i = nodes.findIndex((n) => n.label === other),
          j = edges.indexOf(e);
        return `<div class="line"><div class="bar"><button class="flat" onclick="pick(${i})"><i class="key" style="--c:${colors[nodes[i].type]}"></i>${esc(other)}</button><small>${e.count} 篇</small></div><div class="bar"><small>${esc(e.note || "同篇出现")}</small><div><button onclick="edit(${j},0)">${e.ok ? "✓ 已确认" : "确认"}</button> <button onclick="edit(${j},1)">修改</button> <button onclick="edit(${j},2)">删除</button></div></div></div>`;
      })
      .join("");
}
function edit(i, action) {
  const e = edges[i],
    v = data.edits[e.key] || {};
  if (action === 0) v.ok = !v.ok;
  if (action === 1) {
    const s = prompt("这两个节点有什么联系？", v.note || "");
    if (s === null) return;
    v.note = s.slice(0, 60);
    v.ok = true;
  }
  if (action === 2) {
    if (!confirm("隐藏这对节点的关联？可在空间设置恢复。")) return;
    v.hidden = true;
  }
  data.edits[e.key] = v;
  save();
}
function modal(title, html) {
  $("#title").textContent = title;
  $("#body").innerHTML = html;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
function settings() {
  modal(
    "空间设置",
    `<p>当前为${demo ? "虚构示例" : "个人日记"}空间。两个空间独立保存。</p>
 <button onclick="switchSpace()">切换至${demo ? "我的空间" : "示例空间"}</button>
 <h3>分析方式</h3><label><input type="checkbox" ${ai ? "checked" : ""} onchange="ai=this.checked"> 使用本机 Ollama（本次会话）</label>
 <p class="muted">默认使用离线词表。启用后通过本机服务处理新日记和问答。仅供自我反思，关联不代表因果。</p>
 <h3>本地数据</h3><p>日记明文保存在此浏览器。清除网站数据会丢失记录。请在私人设备使用。</p>
 <button onclick="backup()">导出当前空间 JSON</button> <button onclick="Object.values(data.edits).forEach(v=>v.hidden=false);save();dlg.close()">恢复隐藏关联</button>`,
  );
}
function switchSpace() {
  demo = !demo;
  localStorage.mgMode = demo ? "demo" : "mine";
  load();
  dlg.close();
}
function backup() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)]));
  a.download = "mindgraph-private.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function historyView(related = false) {
  modal(
    related ? sel + " · 相关日记" : "日记时间轴",
    data.rows
      .map((r, i) =>
        related && !r.tags.some((t) => t[0] === sel)
          ? ""
          : refs([r]) +
            `<div class="bar"><small>${esc(r.tags.map((t) => t[0]).join(" · "))}</small><button onclick="removeRow(${i})">删除日记</button></div>`,
      )
      .join("") || "还没有日记",
  );
}
function removeRow(i) {
  if (!confirm("永久删除这篇日记？")) return;
  data.rows.splice(i, 1);
  for (const key of Object.keys(data.edits))
    if (
      !data.rows.some((r) =>
        JSON.parse(key).every((l) => r.tags.some((t) => t[0] === l)),
      )
    )
      delete data.edits[key];
  save();
  historyView();
}
function patterns() {
  const list = edges.filter(
    (e) =>
      e.count > 1 ||
      [0, 1].every((type) =>
        nodes.some((n) => n.type === type && e.pair.includes(n.label)),
      ),
  );
  modal(
    "模式洞察",
    "<p>重复出现的组合及事件与情绪的可能联系。点击查看共同原文。</p>" +
      list
        .map(
          (e) =>
            `<details class="line"><summary>${esc(e.pair.join(" × "))} · ${e.count} 篇</summary>${refs(data.rows.filter((r) => e.pair.every((l) => r.tags.some((t) => t[0] === l))))}</details>`,
        )
        .join("") +
      (!list.length ? "暂无足够记录。" : ""),
  );
}
async function model(payload) {
  const r = await fetch("/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!r.ok) throw Error();
  return r.json();
}
function compose() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  modal(
    "写日记",
    `<small>${demo ? "保存后自动进入我的空间" : "我的空间"} · ${ai ? "本地 AI" : "离线词表"}</small>
 <form><input type="date" required value="${date.toISOString().slice(0, 10)}">
 <textarea rows="7" required placeholder="今天发生了什么？当时有什么感受？"></textarea>
 <label>导入 TXT / Markdown，可多选</label><input type="file" accept=".txt,.md" multiple>
 <p class="muted">每个文件算一篇，采用上方日期。单篇最多 6000 字。</p>
 <button class="primary">提取节点</button><p role="status"></p></form>`,
  );
  const f = $("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const b = f.querySelector("button"),
      status = f.querySelector("p[role]");
    b.disabled = true;
    status.textContent = "正在提取…";
    try {
      const drafts = [];
      for (const text of f.elements[1].value
        .split(/\n---\r?\n/)
        .map((x) => x.trim())
        .filter(Boolean)) {
        if (text.length > 6000) throw Error("单篇超过 6000 字，请拆分。");
        const tags = ai ? (await model({ text })).tags : extract(text);
        if (
          !Array.isArray(tags) ||
          !tags.length ||
          !tags.every(
            (t) =>
              Array.isArray(t) &&
              typeof t[0] === "string" &&
              Number.isInteger(t[1]) &&
              types[t[1]],
          )
        )
          throw Error();
        drafts.push({ text, date: f.elements[0].value, tags });
      }
      if (!drafts.length) throw Error("请填写正文。");
      if (b.isConnected) review(drafts);
    } catch (err) {
      status.textContent =
        err.message.startsWith("单篇") || err.message === "请填写正文。"
          ? err.message
          : "本机模型不可用或输出异常。可关闭 AI 后重试。";
      b.disabled = false;
    }
  };
  f.elements[2].onchange = async (e) => {
    f.elements[1].value = (
      await Promise.all([...e.target.files].map((file) => file.text()))
    ).join("\n---\n");
  };
}
function review(rows) {
  modal(
    "核对节点",
    "<p>每行一个节点，格式为「名称 分类」。可增删或改写。</p><small>" +
      types.join(" / ") +
      "</small><form>" +
      rows
        .map(
          (r) =>
            refs([r]) +
            `<textarea rows="5">${esc(r.tags.map(([l, i]) => l.replace(/\s/g, "") + " " + types[i]).join("\n"))}</textarea>`,
        )
        .join("") +
      '<button class="primary">保存到我的空间</button></form>',
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    for (const [i, r] of rows.entries()) {
      const tags = new Map();
      for (const line of e.target.elements[i].value.trim().split("\n")) {
        const [l, t, ...extra] = line.trim().split(/\s+/);
        if (!l || l.length > 12 || !types.includes(t) || extra.length)
          return alert("请检查名称（1–12 字，无空格）和分类。");
        tags.set(l, types.indexOf(t));
      }
      if (tags.size > 12) return alert("每篇最多 12 个节点");
      r.tags = [...tags];
    }
    if (demo) {
      demo = false;
      localStorage.mgMode = "mine";
      load();
    }
    data.rows.unshift(...rows);
    sel = rows[0].tags[0][0];
    reset();
    if (save()) dlg.close();
  };
}
function ask() {
  modal(
    "历史问答",
    `<p>${ai ? "本机 AI 将参考最多三篇匹配日记。" : "离线模式按关键词查找原文。可在空间设置启用本机 AI。"}</p><form class="row"><input required style="min-width:0;flex:1" placeholder="我什么时候会焦虑？"><button>提问</button></form><div id="answer"></div>`,
  );
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const question = e.target.elements[0].value.trim(),
      out = $("#answer");
    const pairs = Array.from(question, (_, i) =>
      question.slice(i, i + 2),
    ).filter((s) => s.length === 2);
    const rows = data.rows
      .map((r) => ({
        r,
        score:
          pairs.filter((p) => r.text.includes(p)).length +
          5 * r.tags.filter((t) => question.includes(t[0])).length,
      }))
      .filter((x) => x.score)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x) => x.r);
    if (!rows.length) {
      out.textContent = "没有匹配的记录，请尝试具体节点名。";
      return;
    }
    out.innerHTML = "<p>找到 " + rows.length + " 篇相关日记</p>" + refs(rows);
    if (ai) {
      const p = out.firstChild;
      p.textContent = "正在整理原文…";
      try {
        p.textContent = (await model({ question, rows })).answer;
      } catch {
        p.textContent = "模型暂不可用，已列出原文。";
      }
    }
  };
}
load();
