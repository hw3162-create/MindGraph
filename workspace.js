const icons = {
  pen: "M16 4l4 4M4 20l5-1L21 7a2.8 2.8 0 0 0-4-4L5 15zM4 21h16",
  review: "M4 5h16v15H4zM8 3v4m8-4v4M4 10h16M8 14h3m2 0h3M8 17h3",
  orbit:
    "M21 12a9 9 0 1 1 0-.1M7 9C-7 21 6 22 15 15S26 2 17 6M14 12a2 2 0 1 1 0-.1",
  path: "M7 5h9a4 4 0 0 1 0 8H7a3 3 0 0 0 0 6h10M7 5a2 2 0 1 1 0-.1M21 19a2 2 0 1 1 0-.1",
  year: "M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M7 16l3-2 3 2 4-3",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  close: "M6 6l12 12M18 6L6 18",
  home: "M3 10L12 3l9 7v11H3zM9 21v-8h6v8",
  graph:
    "M8 7a3 3 0 1 1 0-.1M21 5a3 3 0 1 1 0-.1M16 19a3 3 0 1 1 0-.1M8 7l7-2M7 9l5 8M18 8l-4 8",
  book: "M5 3h14v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M4 17h15M8 7h7",
  clock: "M22 12a10 10 0 1 1 0-.1M12 6v6l4 3",
  chart: "M4 20v-7m6 7V4m6 16v-9m5 9V7",
  spark: "M10 4Q10 12 2 12q8 0 8 9 0-9 8-9-8 0-8-8M19 2v6m-3-3h6",
  star: "M12 2l3 6.5 7 1-5 5 1 7-6-3.5-6 3.5 1-7-5-5 7-1Z",
  gear: "M15 12a3 3 0 1 1 0-.1M9 4l1-2h4l1 2 3 2 3 1v4l-1 2 1 3-3 4-3-1-1 3h-4l-1-3-3 1-3-4 1-3-1-2V7l3-1Z",
  panel: "M3 4h18v16H3zM9 4v16",
  sliders:
    "M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2 2 0 1 1 0-.1M17 17a2 2 0 1 1 0-.1",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  target: "M21 12a9 9 0 1 1 0-.1M16 12a4 4 0 1 1 0-.1",
  search: "M17 10a7 7 0 1 1 0-.1M15 15l6 6",
  fit: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  back: "M5 5v14M18 5L8 12l10 7z",
  next: "M19 5v14M6 5l10 7-10 7z",
  play: "M6 3l14 9-14 9z",
  pause: "M8 4v16m8-16v16",
  moon: "M21 14A10 10 0 0 1 10 3a9 9 0 1 0 11 11Z",
  sun: "M17 12a5 5 0 1 1 0-.1M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2",
};
function icon(key) {
  return `<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[key]}"/></svg>`;
}
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
let toastID;
function toast(s) {
  clearTimeout(toastID);
  $("#toast").textContent = s;
  $("#toast").hidden = false;
  toastID = setTimeout(() => ($("#toast").hidden = true), 2500);
}
function collapseNav() {
  document.body.classList.toggle("slim");
}
const compact = matchMedia("(max-width:1190px)");
function resizeNav() {
  document.body.classList.toggle("slim", compact.matches);
}
resizeNav();
compact.onchange = resizeNav;
document.addEventListener("click", (e) => {
  if (!e.target.closest("#menu")) $("#menu").hidden = true;
  if (innerWidth <= 900 && !e.target.closest('[data-icon="panel"]'))
    document.body.classList.add("slim");
});
document.onkeydown = (e) => {
  if (
    dlg.open &&
    dlg.classList.contains("page") &&
    e.key === "n" &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    !e.target.matches("input,textarea,select")
  ) {
    e.preventDefault();
    compose();
    return;
  }
  if (dlg.open && e.key === "Escape" && dlg.classList.contains("page")) {
    dlg.close();
    return;
  }
  if (
    dlg.open ||
    e.target.matches("input,textarea,select") ||
    e.ctrlKey ||
    e.metaKey
  )
    return;
  if (e.key === "/") {
    e.preventDefault();
    $("#search").focus();
  }
  if (e.key === "n") compose();
  if (e.key === "Escape") {
    stop();
    reset();
    $("#menu").hidden = true;
  }
  if (e.code === "Space" && e.target === document.body) {
    e.preventDefault();
    play();
  }
};
let firstDay,
  lastDay,
  cursor,
  timer,
  shown = [],
  kind = "network",
  hops = 1,
  minCount = 1,
  marked = new Set();
const { iso, day } = Timeline;
function initPeriod() {
  stop();
  const dates = data.rows.map((r) => r.date).sort();
  firstDay = day(dates[0] || new Date().toISOString().slice(0, 10));
  lastDay = cursor = day(dates.at(-1) || iso(firstDay));
  $("#windowKind").value = "all";
  marked.clear();
  minCount = 1;
  kind = "network";
  clustered = false;
}
function boundsForDate() {
  const snap = $("#windowKind").value === "snap",
    unit = +$("#unit").value;
  const end = iso(cursor);
  return [
    snap
      ? unit === 30
        ? iso(Math.max(firstDay, day(end.slice(0, 7) + "-01")))
        : iso(Math.max(firstDay, cursor - unit + 1))
      : iso(firstDay),
    end,
  ];
}
function renderTime() {
  const [a, b] = boundsForDate(),
    span = lastDay - firstDay + 1;
  const slider = $("#timeRange");
  slider.max = span - 1;
  slider.value = cursor - firstDay;
  $("#dates").textContent = a === b ? a : a + " — " + b;
  const bars = Array(Math.min(90, span)).fill(0),
    bucket = (d) => Math.floor(((d - firstDay) * bars.length) / span);
  data.rows.forEach((r) => {
    const i = bucket(day(r.date));
    if (i >= 0 && i < bars.length) bars[i] += r.tags.length;
  });
  const max = Math.max(...bars, 1);
  $("#bars").innerHTML = bars
    .map(
      (n, i) =>
        `<i title="${n} 次节点记录" class="${i === bucket(cursor) ? "mark" : i >= bucket(day(a)) && i <= bucket(cursor) ? "used" : ""}" style="height:${n ? 20 + (80 * n) / max : 5}%"></i>`,
    )
    .join("");
  $("#ticks").innerHTML = [
    ...new Set([firstDay, Math.round((firstDay + lastDay) / 2), lastDay]),
  ]
    .map((d) => {
      const crossesYear =
        iso(firstDay).slice(0, 4) !== iso(lastDay).slice(0, 4);
      return "<span>" + (crossesYear ? iso(d) : iso(d).slice(5)) + "</span>";
    })
    .join("");
  updateRoute();
  document
    .querySelectorAll("[data-view]")
    .forEach((b) => b.classList.toggle("active", b.dataset.view === kind));
  $("#play").disabled = lastDay === firstDay;
}
function view(v) {
  dlg.close();
  document.body.dataset.page = "";
  stop();
  kind = v;
  clustered = v === "cluster";
  marked.clear();
  if (v === "network") {
    cursor = lastDay;
    $("#windowKind").value = "all";
  }
  reset();
  build();
}
function stop() {
  clearInterval(timer);
  timer = null;
  $("#play").innerHTML = icon("play");
  $("#play").title = "播放";
}
function scrub(n, manual = true) {
  if (manual) stop();
  cursor = Math.min(lastDay, Math.max(firstDay, firstDay + n));
  kind = "time";
  clustered = false;
  build();
}
function step(dir, manual = true) {
  const unit = +$("#unit").value;
  let next = cursor + dir * unit;
  if (unit === 30) {
    const d = new Date(cursor * 86400000);
    next =
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + (dir > 0 ? 2 : 0), 0) /
      86400000;
  }
  scrub(next - firstDay, manual);
  if (dir > 0 && cursor === lastDay) stop();
}
function changePeriod() {
  if ($("#windowKind").value === "compare") {
    $("#windowKind").value = "all";
    scrub(cursor - firstDay);
    comparePanel();
    return;
  }
  scrub(cursor - firstDay);
}
function play() {
  if (timer) {
    stop();
    return;
  }
  if (cursor === lastDay) scrub(0);
  $("#play").innerHTML = icon("pause");
  $("#play").title = "暂停";
  timer = setInterval(() => step(1, false), 1100 / +$("#speed").value);
}
function datePanel() {
  const [a, b] = boundsForDate();
  modal(
    "回放范围",
    `<p>选择起止日期，或恢复全部日记。</p><form><input type="date" required value="${a}"> <input type="date" required value="${b}"><br><button class="primary">应用</button> <button type="button" onclick="initPeriod();build();dlg.close()">全部日期</button></form>`,
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    const [a, b] = e.target.elements;
    if (a.value > b.value) return alert("结束日早于开始日");
    firstDay = day(a.value);
    lastDay = day(b.value);
    $("#windowKind").value = "all";
    scrub(lastDay - firstDay);
    dlg.close();
  };
}
function comparePanel() {
  const span = Math.max(1, Math.floor((lastDay - firstDay + 1) / 2));
  modal(
    "区间对比",
    `<p>比较节点及共现关联占各自时段日记总篇数的比例。空白时段没有可比数据。</p>
 <form>${[firstDay, firstDay + span - 1, Math.min(firstDay + span, lastDay), lastDay].map((d, i) => `${i % 2 ? " 至 " : "<br>" + (i ? "B" : "A") + " "}<input type="date" required value="${iso(d)}">`).join("")}<br><button class="primary">计算变化</button> <button type="button" onclick="generateReflection()" id="reflect">生成观察</button></form><div id="diff"></div>`,
  );
  const form = $("form");
  form.onsubmit = (e) => {
    e.preventDefault();
    report();
  };
  form.onchange = report;
  report();
}
let comparison;
function report() {
  const [a, b, c, d] = Array.from(document.querySelectorAll("#body input")).map(
    (el) => el.value,
  );
  comparison = null;
  if (!a || !b || !c || !d || a > b || c > d) {
    $("#diff").textContent = "请检查两个日期范围。";
    return;
  }
  const A = Timeline.range(data.rows, a, b),
    B = Timeline.range(data.rows, c, d);
  const list = Timeline.compare(A, B, data.edits);
  comparison = { A, B, list };
  const frac = (n, m) =>
    m ? n + " / " + m + " (" + ((100 * n) / m).toFixed(1) + "%)" : "无记录";
  $("#diff").innerHTML =
    `<div id="reflection"></div><p>A · ${A.length} 篇　 B · ${B.length} 篇</p><small>展开查看原文。关联按当前可见性统计，确认变更仅从新版启用时记录。</small>` +
    list
      .map(
        (arr, i) =>
          `<h3>${i ? "关联" : "节点"} · ${arr.length}</h3>` +
          arr
            .map((x, j) => {
              const history = x.log.filter(
                (t) =>
                  (t.date >= a && t.date <= b) || (t.date >= c && t.date <= d),
              );
              return `<details class="line" ontoggle="evidence(this,${i},${j})"><summary>${esc(x.label)}　${A.length && B.length ? (typeof x.change === "number" ? (x.change > 0 ? "+" : "") + x.change + " 篇" : x.change) : "数据不足"}<br><small>${frac(x.left.length, A.length)} → ${frac(x.right.length, B.length)}${history.map((t) => " · " + t.date + (t.ok ? " 确认" : " 取消确认")).join("")}</small></summary><div></div></details>`;
            })
            .join(""),
      )
      .join("");
}
function evidence(el, i, j) {
  if (!el.open || !el.isConnected) return;
  const x = comparison.list[i][j];
  el.lastElementChild.innerHTML = "A" + refs(x.left) + "B" + refs(x.right);
}
async function generateReflection() {
  if (!comparison) return;
  const { A, B, list } = comparison,
    out = $("#reflection"),
    top = list[0].slice(0, 5);
  if (!A.length || !B.length) {
    out.textContent = "两个时段都需要日记。";
    return;
  }
  const rows = top.map((x, i) => ({
    id: i + 1,
    text: `${x.label} 在 A 中有 ${x.left.length}/${A.length} 篇，在 B 中有 ${x.right.length}/${B.length} 篇`,
  }));
  out.innerHTML =
    rows
      .map(
        (r) =>
          `<button class="flat" onclick="const el=$('#diff details:nth-of-type(${r.id})');el.open=true;el.scrollIntoView()">[${r.id}] ${esc(r.text)}</button>`,
      )
      .join("") + "<p>记录比例不代表心理状态变化。</p>";
  if (ai && !data.noMemory && ![...A, ...B].some((r) => r.excluded)) {
    const p = out.querySelector("p");
    p.textContent = "本机模型正在整理统计…";
    try {
      const { answer } = await model({
        question:
          "仅依据这些统计概括日记中的变化，用 [1] 形式标注统计编号，不评判心理状态。",
        rows,
      });
      const ids = [...answer.matchAll(/\[(\d+)\]/g)];
      if (!ids.length || ids.some((m) => !rows[+m[1] - 1])) throw Error();
      p.textContent = answer;
    } catch {
      p.textContent = "模型回答或引用不可用，已列出统计。";
    }
  }
}

// A small landscape drawn from layered contours. No remote artwork or diary input.
function dayPrint() {
  let seed = 435;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function ridge(height, tone, layer) {
    const points = [];
    let rough = 0;
    for (let x = 0; x <= 560; x += 2) {
      rough = rough * 0.87 + (rnd() - 0.48) * 2.6;
      const y = height(x) + rough + Math.sin(x / 9) * 1.2;
      points.push([x, Math.round(y)]);
    }
    const path = "M" + points.map(([x, y]) => x + " " + y).join("L");
    let ink = "";
    if (layer > 0)
      for (const [x, y] of points) {
        const length = 8 + rnd() * 28;
        ink +=
          "M" +
          x +
          " " +
          y +
          "l" +
          Math.floor(-length * 0.54) +
          " " +
          Math.ceil(length);
      }
    return `<path fill="${tone}" d="${path}V270H0Z"/><path stroke="#f7f4e9" stroke-width=".6" opacity=".27" d="${ink}"/>`;
  }
  function pine(x, y, h, col) {
    let d = `M${x} ${y}v-${h}`;
    for (let i = 3; i < h * 0.91; i += 1.3)
      for (const sign of [-1, 1]) {
        const w = Math.round(sign * (0.36 + rnd() * 0.68) * i * 0.22);
        d +=
          "M" +
          x +
          " " +
          Math.round(y - h + i) +
          "l" +
          w +
          " " +
          Math.round(Math.abs(w) * 0.45);
      }
    return `<path d="${d}" stroke="${col}" stroke-width="1.55" fill="none"/>`;
  }
  const far = ridge(
    (x) => 140 - 30 * Math.sin(x / 58) - 0.04 * x,
    "#deddd0",
    0,
  );
  const middle = ridge(
    (x) => 143 + 27 * Math.sin(x / 60) - 0.06 * x,
    "#b5bfae",
    1,
  );
  const shore = (x) => 177 + 26 * Math.cos((x - 340) / 79) - x * 0.026;
  const close = (x) => 224 - 42 * Math.sin((x - 348) / 105);
  let grove = "",
    water = "";
  for (let x = 10; x < 560; x += 4 + rnd() * 4)
    grove += pine(
      Math.floor(x),
      Math.floor(shore(x)) + 6,
      Math.round(9 + rnd() * 24),
      "#748878",
    );
  for (let i = 0; i < 99; i++)
    water += `<path d="M${Math.floor(545 * rnd())} ${Math.round(200 + 70 * rnd())}h${Math.ceil(rnd() * 68)}"/>`;
  const trees = [400, 428, 452, 462, 509, 522, 543]
    .map((x, i) =>
      pine(
        x,
        Math.floor(close(x)) + 10,
        [50, 67, 117, 83, 73, 90, 61][i],
        "#425e50",
      ),
    )
    .join("");
  return `<svg class="dayPrint" viewBox="0 0 560 270" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
  <defs><linearGradient id="veil"><stop stop-color="black"/><stop offset=".33" stop-color="white"/><stop offset=".91" stop-color="white"/><stop offset="1" stop-color="black"/></linearGradient>
  <linearGradient id="drift" x2="0" y2="1"><stop offset=".68" stop-color="white"/><stop offset="1" stop-color="black"/></linearGradient>
  <mask id="hills"><rect width="560" height="270" fill="url(#veil)"/></mask><mask id="driftMask"><rect width="560" height="270" fill="url(#drift)"/></mask></defs>
  <g mask="url(#hills)"><g mask="url(#driftMask)">
  <circle cx="349" cy="83" r="42" fill="#c48063"/>
  ${far}${middle}${grove}${ridge(shore, "#748878", 1)}
  <path fill="#dedfd3" d="M0 199H560V270H0Z"/><g stroke="#f8f5ee" stroke-width="1.2">${water}</g>
  ${trees}${ridge(close, "#425e50", 1)}
  <path fill="none" stroke="#495c50" stroke-width="1.35" stroke-linecap="round" d="M178 73q6-1 9 4 3-6 10-6M211 58q4-1 7 2 2-4 8-4M233 72q3-1 6 2 2-4 7-4"/>
  </g></g></svg>`;
}
function overview() {
  const date = today(),
    current = new Date(date + "T12:00:00");
  const dateText = current.toLocaleDateString(english ? "en-US" : "zh-CN", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const recent = data.rows.slice(0, 3);
  const items = nodes.slice(0, 6);
  const positions = [
    [141, 101],
    [53, 38],
    [237, 40],
    [60, 164],
    [258, 142],
    [172, 202],
  ];
  const pairs = edges.flatMap(({ pair }) => {
    const [a, b] = pair.map((name) => items.findIndex((n) => n.label === name));
    if (a < 0 || b < 0) return [];
    const [x1, y1] = positions[a],
      [x2, y2] = positions[b];
    return [`<path d="M${x1} ${y1}L${x2} ${y2}"/>`];
  });
  const mini = items
    .map((n, i) => {
      const [x, y] = positions[i],
        r = i === 0 ? 11 : 5 + Math.round(Math.sqrt(n.refs.length) / 2);
      return `<g role="button" tabindex="0" data-topic="${i}" aria-label="${esc(n.label)}" transform="translate(${x} ${y})"><circle fill="transparent" r="22"/><circle fill="${colors[n.type]}" r="${r}" stroke="var(--base)" stroke-width="2"/><text text-anchor="middle" y="${i === 1 || i === 2 ? -15 : 23}">${esc(n.label.length > 7 ? n.label.slice(0, 6) + "…" : n.label)}</text></g>`;
    })
    .join("");
  modal(
    "今天",
    `<div id="dayPage">
  <section class="dayLead"><div><time datetime="${date}">${esc(dateText)}</time>
  <h2 tabindex="-1" autofocus>${tr("今天，想写点什么？", "What’s on your mind?")}</h2>
  <button class="primary" id="beginEntry" onclick="compose()">${icon("pen")}${data.drafts.some((d) => !d.entryId) ? tr("继续写日记", "Continue writing") : tr("写日记", "New entry")}<kbd>N</kbd></button></div>${dayPrint()}</section>
  <div class="dayColumns"><section><div class="bar"><h3>${tr("最近的日记", "Recent entries")}</h3><button class="flat" onclick="historyView()">${tr("全部日记", "All entries")} ↗</button></div>
  <div id="recentNotes">${
    recent
      .map((r, i) => {
        const d = new Date(r.date + "T12:00:00");
        return `<button class="noteRow" data-recent="${i}"><time datetime="${r.date}"><b>${r.date.slice(-2)}</b><small>${d.toLocaleDateString(english ? "en-US" : "zh-CN", { month: "short" })}</small></time><span><span class="excerpt">${esc(r.text)}</span><small>${
          r.tags
            .slice(0, 3)
            .map((t) => esc(t[0]))
            .join("　·　") || esc(r.date)
        }</small></span><i>↗</i></button>`;
      })
      .join("") ||
    `<p class="emptyDay">${tr("写下第一篇日记后，可以在这里翻阅。", "Your first entry will appear here.")}</p>`
  }</div>
  </section><section><div class="bar"><h3>${tr("心理图谱", "Mind map")}</h3><button class="flat" onclick="view('network')">${tr("展开", "Explore")} ↗</button></div>
  ${
    items.length
      ? `<svg id="dayMap" viewBox="0 0 320 236"><g fill="none" stroke="var(--link)" stroke-width="1.1">${pairs.join("")}</g>${mini}</svg>
  <p class="mapCaption">${tr("当前时段", "Current period")}　·　${shown.length} ${tr("篇日记", "entries")}</p>`
      : `<p class="emptyDay">${tr("核对日记里的节点，就能从这里看见它们的关联。", "Review topics in a journal entry to see connections.")}</p>`
  }
  </section></div></div>`,
  );
  $("#recentNotes").onclick = (e) => {
    const row = e.target.closest("[data-recent]");
    if (row) historyView(false, recent[+row.dataset.recent].id);
  };
  if (items.length) {
    const openTopic = (e) => {
      const t = e.target.closest("[data-topic]");
      if (!t) return;
      const name = items[+t.dataset.topic].label;
      view("network");
      filter = -1;
      minCount = 1;
      $("#search").value = "";
      pick(nodes.findIndex((n) => n.label === name));
    };
    $("#dayMap").onclick = openTopic;
    $("#dayMap").onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openTopic(e);
      }
    };
  }
}
function toolsPanel() {
  modal(
    "视图与导出",
    `<label>最低出现篇数 <input type="number" value="${minCount}" min="1" onchange="minCount=Math.max(1,+this.value);draw()"></label>
<p>按住 Shift 拖动框选，双击聚焦，右键可固定节点。滚轮缩放，空格播放，N 写日记。</p>
<button onclick="fit();dlg.close()">适应画布</button> <button onclick="clearPins();dlg.close()">解除所有固定</button>
<h3>导出当前画布</h3><p>图片包含当前显示的节点名称，分享前请检查隐私。</p>
<button onclick="exportGraph('svg')">SVG</button> <button onclick="exportGraph('png')">PNG</button>`,
  );
}
function trend(n) {
  const counts = Array(15).fill(0),
    [a, b] = boundsForDate();
  for (const r of n.refs)
    counts[Math.floor(((day(r.date) - day(a)) * 15) / (day(b) - day(a) + 1))]++;
  const high = Math.max(1, ...counts);
  const path = counts
    .map((v, i) => (i ? "L" : "M") + i * 20 + " " + (48 - (40 * v) / high))
    .join(" ");
  return `<svg class="trend" viewBox="0 0 280 52" preserveAspectRatio="none" aria-label="按时段统计出现篇数"><path d="${path} V52H0Z" fill="${colors[n.type]}" opacity=".12"/><path d="${path}" stroke="${colors[n.type]}" stroke-linejoin="round" stroke-width="2.4" fill="none"/></svg><div class="bar"><small>${a}</small><small>${b}</small></div>`;
}
function inspectModel() {
  const node = $("#modelState span");
  node.textContent = ai ? "检查本机模型…" : "离线模式";
  if (ai && provider === "compatible") {
    node.textContent = "自配服务";
    return;
  }
  if (ai)
    fetch("/status")
      .then((r) => r.json())
      .then((d) => {
        if (ai && provider === "ollama")
          node.textContent = d.ready ? "本机 Qwen 可用" : "模型未就绪";
      })
      .catch(() => {
        if (ai && provider === "ollama") node.textContent = "服务不可用";
      });
}
function download(blob, name) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
