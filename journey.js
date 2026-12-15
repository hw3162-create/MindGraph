// Calendar summaries count entries mentioning a tag once, even in older backups.
const Journey = (() => {
  const labels = (r, k) => [
    ...new Set(r.tags.filter(([, t]) => t === k).map(([label]) => label)),
  ];
  function eligible(d) {
    return (d.noMemory ? [] : d.rows.filter((r) => !r.excluded)).sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        (a.time || "").localeCompare(b.time || ""),
    );
  }
  function tally(rows, k) {
    const map = new Map();
    for (const r of rows)
      for (const label of labels(r, k)) {
        if (!map.has(label)) map.set(label, []);
        map.get(label).push(r);
      }
    return [...map]
      .map(([label, refs]) => ({ label, refs }))
      .sort((a, b) => b.refs.length - a.refs.length);
  }
  function annual(d, year) {
    const rows = eligible(d).filter((r) => r.date.slice(0, 4) === year);
    const months = Array.from({ length: 12 }, () => []);
    for (const r of rows) months[Number(r.date.slice(5, 7)) - 1].push(r);
    return {
      year,
      rows,
      months,
      days: new Set(rows.map((r) => r.date)).size,
      emotions: tally(rows, 0),
      actions: tally(rows, 4),
      needs: tally(rows, 3),
    };
  }
  function trend(report, label) {
    return report.months.map((month) => {
      const refs = month.filter((r) => labels(r, 0).includes(label));
      return {
        refs,
        total: month.length,
        percent: month.length
          ? Math.round((100 * refs.length) / month.length)
          : null,
      };
    });
  }
  // One event per new event label, plus every manually marked entry.
  // Compare only consecutive documented dates within a week.
  function milestones(d) {
    const rows = eligible(d),
      days = new Map(),
      seen = new Set(),
      result = [];
    for (const row of rows) {
      if (!days.has(row.date)) days.set(row.date, []);
      days.get(row.date).push(row);
      const events = labels(row, 1),
        fresh = events.filter((x) => !seen.has(x));
      const marked = row.pinned || row.favorite || row.top;
      const important = row.check?.[4];
      if (marked || fresh.length || important)
        result.push({
          kind: "event",
          marked,
          date: row.date,
          title:
            (marked ? events : fresh).join(" · ") ||
            important ||
            row.text.slice(0, 48),
          refs: [row],
        });
      for (const name of events) seen.add(name);
    }
    let last;
    for (const [date, entries] of days) {
      const top = tally(entries, 0);
      const current =
        top[0] && top[0].refs.length !== top[1]?.refs.length ? top[0] : null;
      if (
        current &&
        last &&
        Date.parse(date) - Date.parse(last.date) <= 7 * 86400000 &&
        current.label !== last.label
      )
        result.push({
          kind: "shift",
          date,
          title: last.label + " → " + current.label,
          refs: [...last.refs, ...current.refs],
        });
      last = current ? { ...current, date } : null;
    }
    for (const k of [7, 4])
      for (const { label, refs } of tally(rows, k)) {
        const n = new Set(refs.map((r) => r.date)).size;
        if (k === 7 || n >= 2)
          result.push({
            kind: "practice",
            date: refs.at(-1).date,
            title: label,
            days: n,
            goal: k === 7,
            refs,
          });
      }
    return result.sort((a, b) => a.date.localeCompare(b.date));
  }
  function brief(items) {
    if (items.length <= 8) return items;
    const selected = new Set();
    for (const k of ["event", "practice", "shift"]) {
      const group = items.filter((x) => x.kind === k);
      if (group.length) selected.add(group.at(-1));
    }
    selected.add(items[0]);
    for (const x of items.filter((x) => x.marked).reverse())
      if (selected.size < 8) selected.add(x);
    for (let i = 1; i < 8 && selected.size < 8; i++)
      selected.add(items[Math.round((i / 7) * (items.length - 1))]);
    return items.filter((x) => selected.has(x));
  }
  function markdown(report, note) {
    const { year, rows, days, emotions, needs, actions, months } = report;
    const plain = (s) => String(s).replace(/[\\`*_{}\[\]()<>#|~!]/g, "\\$&");
    return [
      "# MindGraph · " + year + " 年度报告",
      rows.length + " 篇日记 · " + days + " 个记录日",
      "## 各月情绪提及次数",
      ...months.map(
        (m, i) =>
          i +
          1 +
          " 月 · " +
          (m.length
            ? m.length +
              " 篇 · " +
              (tally(m, 0)
                .map((x) => plain(x.label) + " × " + x.refs.length)
                .join("、") || "无情绪标签")
            : "无记录"),
      ),
      ...[
        ["情绪", emotions],
        ["需要", needs],
        ["行动", actions],
      ].map(
        ([name, list]) =>
          "## " +
          name +
          "\n\n" +
          (list
            .map((x) => plain(x.label) + " · " + x.refs.length + " 篇")
            .join("\n\n") || "无标签"),
      ),
      "## 我的观察",
      plain(note),
      "统计仅反映日记中的标签提及情况。",
    ].join("\n\n");
  }
  return { eligible, annual, trend, milestones, brief, markdown };
})();
if (typeof module !== "undefined") module.exports = Journey;
function journeyEmpty() {
  return (
    '<p class="box">' +
    (data.noMemory
      ? tr(
          "长期记忆已关闭。开启后可按授权范围回顾日记。",
          "Memory is off. Enable it to review eligible entries.",
        )
      : tr(
          "暂无允许检索的日记，写下第一篇或检查日记的检索设置。",
          "Write a journal entry or check its retrieval settings.",
        )) +
    "</p>"
  );
}
function journeyYears() {
  return [
    ...new Set(Journey.eligible(data).map((r) => r.date.slice(0, 4))),
  ].reverse();
}
function journeySources(target, rows) {
  let count = 0;
  target.replaceChildren();
  function more() {
    target.querySelector("button")?.remove();
    target.insertAdjacentHTML("beforeend", refs(rows.slice(count, count + 12)));
    count += 12;
    if (count < rows.length) {
      const b = document.createElement("button");
      b.textContent =
        tr("更多原文", "Show more") + " · " + (rows.length - count);
      b.onclick = more;
      target.append(b);
    }
  }
  more();
}
function lifeStory(initialYear = "") {
  const years = journeyYears(),
    all = Journey.milestones(data);
  const names = {
    event: tr("重要经历", "Events"),
    shift: tr("情绪变化", "Emotion changes"),
    practice: tr("成长足迹", "Goals & actions"),
  };
  modal(
    "人生时间线",
    years.length
      ? `<section class="story"><div class="journeyBar">
 <select id="lifeYear" aria-label="${tr("年份", "Year")}"><option value="">${tr("所有年份", "All years")}</option>${years.map((y) => `<option ${initialYear === y ? "selected" : ""}>${y}</option>`).join("")}</select>
 <div class="journeyFilters">${Object.entries({
   "": tr("全部", "All"),
   ...names,
 })
   .map(([k, v]) => `<button data-life="${k}">${v}</button>`)
   .join("")}</div>
 <button id="toAnnual">${tr("查看年报", "Year in review")} ↗</button></div>
 <div class="storyGrid"><section><p id="storyCount"></p><div id="moments"></div><button id="moreMoments">${tr("显示更多", "Show more")}</button></section>
 <section class="storySide"><div class="insightNote">
 <h3>${icon("spark")} ${tr("AI 回顾", "AI reflection")}</h3>
 <p id="lifeOutput" role="status"></p>
 <button id="lifeAI">${tr("生成回顾", "Generate reflection")}</button>
 <details><summary>${tr("核对将发送的内容", "Preview model input")}</summary><div id="aiEvidence"></div></details></div>
 <h3 id="momentHead"></h3><div id="momentText"></div></section></div></section>`
      : journeyEmpty(),
  );
  if (!years.length) return;
  let kind = "",
    items = [],
    count = 0,
    summary = [],
    controller = null;
  const list = $("#moments"),
    year = $("#lifeYear"),
    output = $("#lifeOutput"),
    generate = $("#lifeAI"),
    side = $("#momentText");
  function inspect(x, scroll) {
    list
      .querySelectorAll("button")
      .forEach((b) =>
        b.setAttribute("aria-pressed", items[+b.dataset.moment] === x),
      );
    $("#momentHead").textContent = x
      ? x.title + " · " + x.refs.length + tr(" 篇依据", " sources")
      : "";
    journeySources(side, x?.refs || []);
    if (scroll && innerWidth <= 900)
      $("#momentHead").scrollIntoView({ block: "start" });
  }
  function addPage() {
    const batch = items.slice(count, count + 18);
    list.insertAdjacentHTML(
      "beforeend",
      batch
        .map(
          (x, i) =>
            `<button class="moment ${x.kind}" data-moment="${count + i}"><time>${x.date}</time><span><small>${names[x.kind]} ${x.marked ? "★" : ""} ${x.days ? (x.goal ? tr("目标", "Goal") : tr("行动", "Action")) + " · " + x.days + tr(" 天", " days") : ""}</small><strong>${esc(x.title)}</strong></span></button>`,
        )
        .join(""),
    );
    count += batch.length;
    $("#moreMoments").hidden = count >= items.length;
  }
  function render() {
    controller?.abort();
    controller = null;
    items = all.filter(
      (x) => (!kind || kind === x.kind) && x.date.startsWith(year.value),
    );
    document
      .querySelectorAll("[data-life]")
      .forEach((b) => b.setAttribute("aria-pressed", b.dataset.life === kind));
    count = 0;
    list.replaceChildren();
    addPage();
    inspect(items[0]);
    $("#storyCount").textContent = items.length
      ? items.length +
        tr(
          " 条线索。展示首次出现的事件、标记日记、七天内相邻记录日最常见情绪标签的变化，以及目标和跨日重复的行动。按最后出现日归档。",
          " leads. First events, marked entries, changes in the most frequent emotion on adjacent logged days within a week, goals and recurring actions. Filed under the last occurrence.",
        )
      : tr(
          "暂无符合条件的线索。可以为日记补充标签或标记重点。",
          "No matches. Add tags or pin a journal entry.",
        );
    summary = Journey.brief(items);
    $("#aiEvidence").innerHTML = summary
      .map(
        (x, i) =>
          `<button data-evidence="${i}">[${i + 1}] ${x.date} · ${esc(x.title.slice(0, 72))}</button>`,
      )
      .join("");
    generate.disabled = !ai || !items.length;
    output.textContent = ai
      ? tr(
          "仅在点击后向已选模型发送下方最多 8 条线索。请对照原文核实。",
          "Only the previewed highlights (up to 8) go to the selected model when requested. Check sources.",
        )
      : tr(
          "时间线已在本机整理。可在设置中开启模型，再生成带引用的回顾。",
          "Timeline ready offline. Enable a model in Settings for a cited reflection.",
        );
  }
  list.onclick = (e) => {
    const b = e.target.closest("[data-moment]");
    if (b) inspect(items[+b.dataset.moment], true);
  };
  $("#aiEvidence").onclick = (e) => {
    const b = e.target.closest("[data-evidence]");
    if (b) inspect(summary[+b.dataset.evidence], true);
  };
  generate.onclick = async () => {
    const current = (controller = new AbortController());
    request = current;
    generate.disabled = true;
    output.textContent = tr("正在整理…", "Reflecting…");
    try {
      const { answer } = await model(
        {
          question:
            "按时间顺序选取三条线索，每行仅复述一条记录，开头必须引用该记录的 [id]，保留原日期和标题。请勿合并不同记录或推断原因和进步。最后提一个开放问题。",
          rows: summary.map((x, i) => ({
            id: i + 1,
            date: x.date,
            text: "[" + (i + 1) + "] " + x.title.slice(0, 72),
          })),
        },
        current.signal,
      );
      if (!answer || !Engine.validCitations(answer, summary.length))
        throw Error();
      if (!current.signal.aborted && output.isConnected) {
        output.textContent =
          answer +
          "\n" +
          tr(
            "AI 生成，编号仅验证范围，请点开下方来源核对日期和内容。",
            "AI-generated. Numbers are range-checked only. Verify dates and claims below.",
          );
        $("#aiEvidence").parentElement.open = true;
      }
    } catch {
      if (!current.signal.aborted)
        output.textContent = tr(
          "模型不可用或引用无效。请核对下方线索。",
          "Model unavailable or invalid citations. Review the sources below.",
        );
    } finally {
      if (request === current) request = null;
      if (controller === current) generate.disabled = false;
    }
  };
  $("#moreMoments").onclick = addPage;
  year.onchange = render;
  $("#toAnnual").onclick = () => yearBook(year.value || years[0]);
  document.querySelectorAll("[data-life]").forEach(
    (b) =>
      (b.onclick = () => {
        kind = b.dataset.life;
        render();
      }),
  );
  render();
}
function yearBook(selected) {
  const years = [
      ...new Set([
        ...journeyYears(),
        ...(!data.noMemory ? Object.keys(data.yearNotes || {}) : []),
      ]),
    ]
      .sort()
      .reverse(),
    year = years.includes(selected) ? selected : years[0];
  if (!year) {
    modal("年度报告", journeyEmpty());
    return;
  }
  const report = Journey.annual(data, year),
    { rows, days, months, emotions, actions, needs } = report;
  const stats = [
    [tr("常见情绪", "Emotions"), emotions],
    [tr("经常写到的行动", "Actions"), actions],
    [tr("反复提及的需要", "Needs"), needs],
  ];
  modal(
    "年度报告",
    `<section id="annual">
 <div class="journeyBar"><select id="reportYear" aria-label="${tr("报告年份", "Year")}">${years.map((y) => `<option ${year === y ? "selected" : ""}>${y}</option>`).join("")}</select>
 <button id="toLife">${tr("查看人生时间线", "Life timeline")} ↗</button><button id="exportYear">${tr("下载年报", "Download review")} ↓</button></div>
 <div class="yearCover"><div><strong>${year}</strong><p>${tr("这一年，你在 ", "You wrote on ")}<b>${days}</b>${tr(" 天里写下了 ", " days, with ")}<b>${rows.length}</b>${tr(" 篇日记。", " entries.")}</p><small>${rows.length ? rows[0].date + " — " + rows.at(-1).date : tr("无记录", "No entries")} · ${tr("仅含可检索日记", "Eligible entries only")}</small></div>
 <div id="yearDays" aria-hidden="true"></div></div>
 <div class="journeyBar"><h3>${tr("每月情绪提及比例", "Monthly emotion mentions")}</h3>
 <select id="feeling" aria-label="${tr("情绪标签", "Emotion")}" ${emotions.length ? "" : "disabled"}>${emotions.map((e, i) => `<option value="${i}">${esc(e.label)}</option>`).join("") || "<option>—</option>"}</select></div>
 <small>${tr("每月提到该情绪的篇数 ÷ 当月记录总数。横线表示没有数据。点击月份核对依据。", "Share of entries mentioning this emotion. A dash marks missing data. Select a month to check entries.")}</small>
 <div id="monthBars"></div>
 <div class="yearRanks">${stats
   .map(
     ([name, group], k) =>
       `<section><h3>${name}</h3>${
         group
           .slice(0, 4)
           .map(
             (x, i) =>
               `<button data-rank="${k}-${i}"><span>${esc(x.label)}</span><b>${x.refs.length}</b></button>`,
           )
           .join("") || tr("暂无标签", "No tags")
       }</section>`,
   )
   .join("")}</div>
 <details id="yearEvidence"><summary></summary><div></div></details>
 <label class="yearNote">${tr("我的年度观察", "My reflection")}<textarea id="yearNote" rows="3" maxlength="3000" placeholder="${tr("回看这些日子，哪件小事是你希望继续做的？", "What small thing would you like to keep doing?")}"></textarea></label>
 <div class="journeyBar"><button id="storeYear" class="primary">${tr("保存观察", "Save note")}</button><button id="deleteYear">${tr("删除观察", "Delete note")}</button><small id="yearStatus" role="status"></small></div>
 <small>${tr("记录次数无法衡量情绪强度。观察需手动保存，随空间备份，独立于日记保留，不参与模型检索。", "Counts do not measure intensity. Save notes explicitly. They remain in space backups independently of entries and stay out of model retrieval.")}</small>
 </section>`,
  );
  const note = $("#yearNote"),
    evidence = $("#yearEvidence"),
    bars = $("#monthBars"),
    choice = $("#feeling");
  const first = Timeline.day(year + "-01-01"),
    last = Timeline.day(year + "-12-31"),
    logged = new Set(rows.map((r) => r.date));
  $("#yearDays").innerHTML = Array.from(
    { length: last - first + 1 },
    (_, i) =>
      `<i class="${logged.has(Timeline.iso(first + i)) ? "logged" : ""}"></i>`,
  ).join("");
  function show(name, sources, open = true) {
    evidence.querySelector("summary").textContent =
      name + " · " + sources.length + tr(" 篇依据", " entries");
    journeySources(evidence.querySelector("div"), sources);
    evidence.open = open;
    if (open) evidence.scrollIntoView({ block: "nearest" });
  }
  function draw() {
    const label = emotions[Number(choice.value)]?.label,
      series = Journey.trend(report, label);
    bars.innerHTML = series
      .map(
        (m, i) =>
          `<button data-month="${i}" ${m.total ? "" : "disabled"}><b>${m.total && label ? m.percent + "%" : "—"}</b><span><i style="height:${label ? m.percent || 0 : 0}%"></i></span><small>${i + 1}${tr("月", "")}</small></button>`,
      )
      .join("");
    bars.onclick = (e) => {
      const b = e.target.closest("[data-month]");
      if (!b) return;
      const i = Number(b.dataset.month),
        m = series[i];
      show(
        year +
          "-" +
          String(i + 1).padStart(2, "0") +
          (label ? " · " + label + " " + m.refs.length + "/" + m.total : ""),
        label && m.refs.length ? m.refs : months[i],
      );
    };
    show(year, rows, false);
  }
  choice.onchange = draw;
  draw();
  document.querySelectorAll("[data-rank]").forEach(
    (b) =>
      (b.onclick = () => {
        const [k, i] = b.dataset.rank.split("-"),
          item = stats[k][1][i];
        show(item.label, item.refs);
      }),
  );
  const status = $("#yearStatus"),
    saveNote = $("#storeYear"),
    deleteNote = $("#deleteYear");
  const initial = () => data.yearNotes?.[year] || "";
  note.value = initial();
  function refreshNote() {
    const dirty = note.value !== initial();
    status.textContent = dirty
      ? tr("尚未保存", "Unsaved")
      : initial()
        ? tr("已保存", "Saved")
        : "";
    saveNote.disabled = !dirty || !note.value.trim();
    deleteNote.hidden = !initial();
  }
  note.oninput = refreshNote;
  refreshNote();
  async function persist(remove) {
    if (
      remove &&
      !confirm(tr("删除本年度保存的观察？", "Delete this year’s note?"))
    )
      return;
    const candidate = structuredClone(data);
    candidate.yearNotes ??= {};
    if (remove) delete candidate.yearNotes[year];
    else candidate.yearNotes[year] = note.value;
    note.readOnly = saveNote.disabled = deleteNote.disabled = true;
    try {
      if (await storeReview(candidate, note)) {
        note.value = initial();
        refreshNote();
        if (remove) status.textContent = tr("已删除", "Deleted");
        else if (temporary)
          status.textContent = tr("仅在临时空间保留", "Temporary space only");
      }
    } catch {
      refreshNote();
      status.textContent = tr(
        "保存失败，请检查容量或其他窗口，先下载年报。",
        "Save failed. Check storage and other windows. Download a copy first.",
      );
    } finally {
      note.readOnly = deleteNote.disabled = false;
    }
  }
  saveNote.onclick = () => persist(false);
  deleteNote.onclick = () => persist(true);
  const leave = () =>
    note.value === initial() ||
    confirm(
      tr("尚未保存的观察会丢失，继续？", "Leave without saving your note?"),
    );
  $("#reportYear").onchange = (e) => {
    if (leave()) yearBook(e.target.value);
    else e.target.value = year;
  };
  $("#toLife").onclick = () => {
    if (leave()) lifeStory(year);
  };
  $("#exportYear").onclick = () => {
    if (
      confirm(
        tr(
          "下载含情绪标签、统计和观察的明文 Markdown 文件？",
          "Download a plain-text Markdown file with tags, counts and your reflection?",
        ),
      )
    )
      download(
        new Blob([Journey.markdown(report, note.value)], {
          type: "text/markdown;charset=utf-8",
        }),
        "MindGraph-" + year + ".md",
      );
  };
}
