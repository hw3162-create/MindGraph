// Translate application controls only. User text, evidence and model responses stay verbatim.
let english = localStorage.mgLang === "en";
const tr = (zh, en) => (english ? en : zh);
const uiText = {
  "3D 心理宇宙": "3D universe",
  人生时间线: "Life timeline",
  年度报告: "Year in review",
  写日记: "New entry",
  工作空间: "Workspace",
  回顾: "Review",
  心理图谱: "Mind map",
  日记: "Journal",
  时间演化: "Timeline",
  探索: "Explore",
  模式洞察: "Insights",
  "AI 助手": "Assistant",
  重点记忆: "Memory",
  心灵镜像: "Mirror",
  离线模式: "Offline",
  设置: "Settings",
  关系: "Network",
  聚类: "Clusters",
  聚焦: "Focus",
  时间: "Time",
  累计: "All to date",
  快照: "Snapshot",
  对比: "Compare",
  按天: "Day",
  按周: "Week",
  按月: "Month",
  区间对比: "Compare periods",
  "示例 · 90 天 ▾": "90-day demo ▾",
  "示例空间 ▾": "Sample ▾",
  "我的空间 ▾": "My journal ▾",
  "无痕空间 ▾": "Temporary ▾",
  节点详情: "Topic",
  原文片段: "Excerpt",
  "查看全部相关日记 ↗": "Related entries ↗",
  确认: "Confirm",
  修改: "Edit",
  删除: "Remove",
  同篇出现: "Same entry",
  "✓ 已确认": "✓ Confirmed",
  情绪: "Feeling",
  事件: "Event",
  想法: "Thought",
  需求: "Need",
  行为: "Action",
  人物: "Person",
  地点: "Place",
  目标: "Goal",
  全部日记: "All entries",
  编辑日记: "Edit entry",
  核对节点: "Review topics",
  确认保存: "Save entry",
  丢弃草稿: "Discard",
  预览: "Preview",
  返回编辑: "Back to draft",
  日历: "Calendar",
  列表: "List",
  按日期: "Date",
  最近编辑: "Edited",
  收藏: "Favorites",
  "＋ 新草稿": "+ New draft",
  空间与隐私: "Workspace & privacy",
  我的空间: "My journal",
  无痕空间: "Temporary",
  经典示例: "Classic",
  "90 天示例": "90-day demo",
  加密备份: "Encrypted backup",
  导入并预览: "Restore preview",
  立即锁定: "Lock now",
  启用加密和应用锁: "Encrypt & lock",
  清空当前空间: "Erase workspace",
  "导出 JSON": "Export JSON",
  恢复隐藏关联: "Restore hidden links",
  备份与恢复: "Backup & recovery",
  历史问答: "Assistant",
  发送: "Send",
  停止: "Stop",
  重新生成: "Regenerate",
  保存对话: "Save chat",
  删除对话: "Delete chat",
  收藏对话: "Favorite chat",
  保存为反思: "Save reflection",
  最近一周: "Last week",
  更新: "Update",
  生成每周观察: "Weekly review",
  打开心灵镜像: "Open mirror",
  今天: "Today",
  下载周报: "Export report",
  跳过: "Skip",
  确认并存为反思: "Save reflection",
  "AI 追问": "Ask AI",
  "虚线代表同篇共现，确认后变为实线。":
    "Dashed links indicate co-occurrence. Confirm a link to make it solid.",
  切换侧栏: "Toggle sidebar",
  "写日记 N": "New entry N",
  使用指南: "Quick tour",
  导出与筛选: "Export & filters",
  分析方式: "Model",
  搜索节点: "Find topics",
  切换草稿: "Change draft",
  关闭: "Close",
  放大: "Zoom in",
  缩小: "Zoom out",
  上一步: "Back",
  下一步: "Next",
  播放: "Play",
  暂停: "Pause",
  适应画布: "Fit view",
  重置视图: "Reset view",
  "草稿名称（选填）": "Draft title (optional)",
  "自由书写，支持 Markdown 标题、粗体与列表":
    "Write freely. Markdown headings, bold and lists are supported.",
  "搜索正文、节点、标签": "Search entries, topics or tags",
  "想从哪段经历开始？": "What would you like to explore?",
};
const originals = new WeakMap();
function localize(root) {
  const scope =
    "nav span,nav small,#beginEntry,#writeNow span,.group button,footer b,footer option,footer button,#mode,#pageName,#legend button,aside h3,aside>.bar small,aside>.bar .tag,aside>button,aside>small,aside button[onclick^='edit'],#title,#body button:not(.threads button,[data-source],[data-turn]),#order option";
  const targets = [...root.querySelectorAll(scope)];
  if (root.matches?.(scope)) targets.push(root);
  for (const el of targets)
    for (const node of el.childNodes) {
      if (node.nodeType !== 3) continue;
      const value = node.data.trim(),
        key = originals.get(node) || value;
      if (!Object.hasOwn(uiText, key)) continue;
      originals.set(node, key);
      const next = tr(key, uiText[key]);
      if (next !== value) node.data = node.data.replace(value, next);
    }
  for (const el of root.querySelectorAll(
    "input[placeholder],textarea[placeholder],header [title],button[data-icon][title]",
  )) {
    const attr = el.hasAttribute("placeholder") ? "placeholder" : "title";
    const key = originals.get(el) || el.getAttribute(attr);
    if (!Object.hasOwn(uiText, key)) continue;
    originals.set(el, key);
    el.setAttribute(attr, tr(key, uiText[key]));
  }
}
function applyLanguage() {
  document.documentElement.lang = tr("zh-CN", "en");
  $("#lang").textContent = tr("EN", "中文");
  $("#lang").title = tr("English interface", "切换为中文");
  localize(document);
}
function changeLanguage() {
  english = !english;
  localStorage.mgLang = english ? "en" : "zh";
  applyLanguage();
  if (data) {
    if (dlg.open && dlg.dataset.surface === "今天") overview();
    renderTime();
    detail();
  }
}
const observeUi = new MutationObserver((records) => {
  const roots = new Set();
  for (const r of records) {
    const el = r.target;
    if (el.closest?.("#map,#bars,#turns,#live,.prose")) continue;
    if (el.matches?.("#pageName,#mode,nav span")) roots.add(el);
    else if (
      el === document.querySelector("aside") ||
      el.id === "title" ||
      el.id === "legend" ||
      el.closest?.("#body")
    )
      roots.add(el);
  }
  for (const root of roots) localize(root);
});
observeUi.observe(document.body, { subtree: true, childList: true });
applyLanguage();
function guide() {
  modal(
    tr("一起读懂图谱", "Explore your graph"),
    `<div class="walkthrough">
 <p>${tr("点开一个主题，沿着连线回到那天的记录。", "Select a topic and trace its links to a journal entry.")}</p>
 <button id="tryGraph"><b>01</b>${tr("选一个节点，查看来源", "Inspect a topic and its source")}</button>
 <button id="tryTime"><b>02</b>${tr("回到最初的七天", "Revisit the first seven days")}</button>
 <button onclick="mirror()"><b>03</b>${tr("读一份本周观察", "Read a weekly reflection")}</button>
 <p>${tr("开始记录前，在设置里选择「我的空间」。临时体验请选择「无痕空间」，刷新即清空。", "For personal writing choose My journal. Temporary data disappears on reload. Some prompts and analysis remain in Chinese.")}</p>
 <button class="primary" onclick="settings()">${tr("打开空间与隐私", "Workspace & privacy")}</button></div>`,
  );
  $("#tryGraph").onclick = () => {
    dlg.close();
    view("network");
    const i = Math.max(
      0,
      nodes.findIndex((n) => n.label === "散步"),
    );
    if (nodes.length) pick(i);
    else compose();
  };
  $("#tryTime").onclick = () => {
    dlg.close();
    view("time");
    scrub(Math.min(6, lastDay - firstDay));
  };
}
