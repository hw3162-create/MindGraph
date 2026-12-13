// Standalone demo. Fictional journal, no telemetry, storage, AI or imports.
const $ = (id) => document.getElementById(id);
const topics = [
  ["紧张", "Nerves", 316, 180, 0],
  ["汇报", "Talk", 157, 113, 1],
  ["加班", "Overtime", 72, 230, 1],
  ["散步", "Walk", 464, 277, 2],
  ["平静", "Calm", 585, 173, 0],
  ["朋友", "Friend", 594, 355, 3],
  ["休息", "Rest", 293, 359, 3],
  ["读书", "Read", 477, 66, 2],
  ["疲惫", "Tired", 142, 347, 0],
];
const rows = [
  [
    "准备工作汇报时，我有些紧张。",
    "I felt nervous preparing a talk for work.",
    0,
    1,
  ],
  [
    "又加班改了三版，回家时很疲惫。",
    "Three revisions and overtime left me tired.",
    2,
    8,
  ],
  [
    "汇报前一天还在加班，心里有些紧张。",
    "I was nervous working late the night before the talk.",
    0,
    1,
    2,
  ],
  [
    "今天很疲惫，想留一点时间休息。",
    "I felt tired and wanted to set aside time to rest.",
    8,
    6,
  ],
  [
    "汇报结束后还是紧张，去河边散步了。",
    "Still nervous after the talk, I walked by the river.",
    0,
    1,
    3,
  ],
  [
    "和朋友散步，我们聊起了各自紧张的时刻。",
    "On a walk with a friend we talked about times we felt nervous.",
    3,
    5,
    0,
  ],
  [
    "我把晚上留给休息，在窗边安静读书。",
    "I spent the evening resting and reading by the window.",
    6,
    7,
  ],
  [
    "今天很平静，和朋友散步到了桥边。",
    "I felt calm today. A friend and I walked to the bridge.",
    3,
    4,
    5,
  ],
  [
    "在树下读书的那半小时，心里很平静。",
    "I felt calm while reading under a tree for half an hour.",
    4,
    7,
  ],
  [
    "汇报前有点紧张，读了几页书。",
    "I was nervous before the talk and read a few pages.",
    0,
    1,
    7,
  ],
  [
    "午休和朋友去散步，回来时觉得平静。",
    "A walk with a friend at lunch. I felt calm on returning.",
    3,
    5,
    4,
  ],
  [
    "今天给自己留了一段休息时间，散步时很平静。",
    "I made time for rest today and felt calm on my walk.",
    6,
    3,
    4,
  ],
];
let en = !navigator.language.startsWith("zh"),
  chosen = 3,
  timer = null;
const tr = (zh, eng) => (en ? eng : zh),
  label = (i) => topics[i][+en],
  date = (i) => "2026-06-" + String(i + 1).padStart(2, "0");
function choose(i, key = false) {
  chosen = i;
  render();
  if (key) document.querySelector("#map [data-id='" + i + "']").focus();
}
function render() {
  document.documentElement.lang = tr("zh-CN", "en");
  $("locale").textContent = tr("EN", "中文");
  $("tag").textContent = tr(
    "互动示例  /  虚构日记",
    "INTERACTIVE DEMO  /  FICTIONAL JOURNAL",
  );
  $("headline").textContent = tr(
    "一段经历，连起哪些感受？",
    "What shows up together?",
  );
  $("hint").textContent = tr(
    "点一个节点，看看哪些日记把它们连在一起。拖动日期，回看这些关联如何出现。",
    "Select a topic to see the entries behind it. Scrub the timeline to watch connections form.",
  );
  $("map").setAttribute("aria-label", tr("心理图谱", "Journal graph"));
  $("note").textContent = tr(
    "仅含虚构示例 · 连线表示同篇出现，不代表因果。演示不保存输入。",
    "Fictional entries only. Lines show co-occurrence, not causation. No entries are saved.",
  );
  $("download").textContent = tr("下载本地版 ZIP ↓", "Download source ZIP ↓");
  $("eyebrow").textContent = tr("日记原文", "JOURNAL ENTRIES");
  $("dayLabel").textContent = tr("时间演化", "Timeline");
  $("play").textContent = timer ? "Ⅱ" : "▶";
  $("play").setAttribute(
    "aria-label",
    timer ? tr("暂停", "Pause") : tr("播放", "Play"),
  );
  const end = +$("day").value,
    pool = rows.slice(0, end),
    counts = topics.map((_, i) => pool.filter((r) => r.includes(i)).length);
  if (!counts[chosen]) chosen = counts.indexOf(Math.max(...counts));
  $("date").textContent = date(end - 1);
  $("tabs").innerHTML = [4, 8, 12]
    .map(
      (n, i) =>
        '<button data-n="' +
        n +
        '" aria-pressed="' +
        (n === end) +
        '">' +
        [
          tr("前四天", "4 days"),
          tr("前八天", "8 days"),
          tr("全部", "All days"),
        ][i] +
        "</button>",
    )
    .join("");
  let links = "",
    nodes = "";
  topics.forEach(([, , x, y, c], i) => {
    if (!counts[i]) return;
    topics.slice(0, i).forEach(([, , u, v], j) => {
      const weight = pool.filter((r) => r.includes(i) && r.includes(j)).length;
      if (weight)
        links +=
          '<line x1="' +
          x +
          '" y1="' +
          y +
          '" x2="' +
          u +
          '" y2="' +
          v +
          '" stroke="' +
          ([i, j].includes(chosen) ? "#8c80d7" : "#cbd1e5") +
          '" stroke-dasharray="5 6" stroke-width="' +
          (1 + weight * 0.7) +
          '"/>';
    });
    const selected = i === chosen,
      r = 38 + counts[i] * 3,
      ink = ["#7555c6", "#456db5", "#187e75", "#b05e7c"][c],
      paper = ["#ebe5ff", "#deeaff", "#d9f2ec", "#fae5ee"][c];
    nodes +=
      '<g transform="translate(' +
      x +
      " " +
      y +
      ')" role="button" tabindex="0" aria-label="' +
      label(i) +
      '" aria-pressed="' +
      selected +
      '" data-id="' +
      i +
      '">' +
      (selected
        ? '<circle r="' +
          (r + 17) +
          '" fill="' +
          ink +
          '" opacity=".08"/><circle r="' +
          (r + 9) +
          '" fill="none" stroke="' +
          ink +
          '" stroke-dasharray="2 4"/>'
        : "") +
      '<circle class="node" r="' +
      r +
      '" fill="' +
      (selected ? ink : paper) +
      '" stroke="' +
      ink +
      '"/><text y="6" fill="' +
      (selected ? "white" : "#22243e") +
      '">' +
      label(i) +
      "</text></g>";
  });
  $("map").innerHTML = links + nodes;
  $("name").textContent = label(chosen);
  $("frequency").textContent = tr(
    "出现于 " + end + " 篇中的 " + counts[chosen] + " 篇",
    counts[chosen] + " of " + end + " entries",
  );
  $("entries").innerHTML = pool
    .map((r, i) =>
      r.includes(chosen)
        ? "<article><time>" +
          date(i) +
          "</time><p>" +
          r[+en] +
          "</p>" +
          r
            .slice(2)
            .filter((j) => j !== chosen)
            .map((j) => '<button data-id="' + j + '">' + label(j) + "</button>")
            .join("") +
          "</article>"
        : "",
    )
    .reverse()
    .join("");
  $("entries").scrollTop = 0;
}
function pause() {
  clearInterval(timer);
  timer = null;
}
document.onclick = (e) => {
  const id = e.target.closest("[data-id]")?.dataset.id;
  if (id !== undefined) {
    pause();
    choose(+id);
  }
  if (e.target.dataset.n) {
    pause();
    $("day").value = e.target.dataset.n;
    render();
  }
};
$("map").onkeydown = (e) => {
  if (["Enter", " "].includes(e.key) && e.target.dataset.id) {
    e.preventDefault();
    pause();
    choose(+e.target.dataset.id, true);
  }
};
$("day").oninput = () => {
  pause();
  render();
};
$("locale").onclick = () => {
  en = !en;
  render();
};
$("play").onclick = () => {
  if (timer) pause();
  else {
    if (+$("day").value === 12) $("day").value = 1;
    timer = setInterval(() => {
      $("day").stepUp();
      if (+$("day").value === 12) pause();
      render();
    }, 1100);
  }
  render();
};
render();
