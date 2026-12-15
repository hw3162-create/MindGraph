let provider = "ollama",
  embedding = "nomic-embed-text",
  useVectors = false,
  request = null;
function abortChat() {
  request?.abort();
  request = null;
}
dlg.addEventListener("close", () => {
  if (!dlg.open) {
    abortChat();
    document.body.dataset.page = "";
    updateRoute();
  }
});
async function model(payload, signal) {
  if (!ai) throw Error("AI 已关闭");
  const res = await fetch("/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, provider }),
    signal,
  });
  if (!res.ok) throw Error("模型不可用");
  return res.json();
}
async function recall(q, signal, pool = Engine.allowed(data, shown)) {
  const rows = /上一次|最近一次/.test(q)
      ? pool.slice().sort((a, b) => b.date.localeCompare(a.date))
      : pool,
    matches = [],
    weights = new Map();
  if (!rows.length) return [];
  const { nodes: eligible, edges: links } = Timeline.graph(rows, data.edits);
  if (ai) {
    const labels = eligible.slice(0, 180).map((n) => n.label);
    if (labels.length)
      try {
        const result = await model({ question: q, labels }, signal);
        matches.push(...result.matches.filter((m) => labels.includes(m)));
      } catch {
        if (!signal.aborted) toast("语义匹配不可用，保留离线检索");
      }
    if (useVectors && !signal.aborted)
      try {
        const part = Memory.vectorPool(q, rows, matches),
          res = await fetch("/vectors", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal,
            body: JSON.stringify({
              embedding,
              texts: [q, ...part.map((r) => r.text.slice(0, 480))],
            }),
          });
        if (!res.ok) throw Error();
        const { vectors } = await res.json();
        if (!Array.isArray(vectors) || vectors.length !== part.length + 1)
          throw Error();
        part.forEach((r, i) => {
          const score = Engine.cosine(vectors[0], vectors[i + 1]);
          if (score > (embedding === "bge-m3" ? 0.4 : 0.55))
            weights.set(r.id, score);
        });
      } catch {
        if (!signal.aborted) toast("向量模型不可用，继续按词项与路径检索");
      }
  }
  const notes = data.memories.filter((m) =>
    m.sources.every((id) => rows.some((r) => r.id === id)),
  );
  const enriched = rows.map((r) => ({
    ...r,
    text: [
      r.text,
      ...notes.filter((m) => m.sources.includes(r.id)).map((m) => m.text),
    ].join("\n"),
  }));
  let hits = Memory.retrieve(
    q,
    enriched,
    links,
    matches,
    weights,
    data.priority || 1.32,
  );
  if (
    ai &&
    provider === "ollama" &&
    useVectors &&
    embedding === "bge-m3" &&
    !signal.aborted
  ) {
    try {
      hits = await Memory.corroborate(q, rows, hits, weights, (payload) =>
        model(payload, signal),
      );
    } catch {
      if (!signal.aborted) toast("无法核对语义候选，保留原有来源");
    }
  }
  return hits.map((h) => ({
    ...h,
    row: rows[h.id],
    note: notes
      .filter((m) => m.sources.includes(rows[h.id].id))
      .map((m) => m.text)
      .join("；"),
  }));
}
function memories() {
  const rows = data.rows;
  modal(
    "重点记忆",
    `<p class="muted">原始事件来自日记。语义笔记与反思仅在你确认后保存。星标影响相关记录的排序。</p>
 <label>重点权重 <input type="range" min="1" max="2" step=".01" value="${data.priority || 1.32}" onchange="data.priority=+this.value;save();memories()"> ${data.priority || 1.32}</label>
 <div class="row"><button onclick="newNote()">添加语义笔记</button><button onclick="aliases()">实体与别名</button><button onclick="if(confirm('导出明文记忆和来源？'))jsonFile({memories:data.memories,rows:data.rows.filter(r=>r.pinned||data.memories.some(m=>m.sources.includes(r.id)))},'memories')">导出记忆</button>
 <button onclick="if(confirm('清除保存的反思与对话？')){data.memories=data.memories.filter(m=>m.kind!=='反思');data.chats=[];save();memories()}">清除派生记忆</button></div>
 <h3>已确认 · ${data.memories.length}</h3>${data.memories
   .map(
     (
       m,
       i,
     ) => `<article class="entry"><small>${esc(m.kind)} · ${m.date}</small><div class="prose">${md(m.text)}</div><details><summary>查看依据</summary>${refs(rows.filter((r) => m.sources.includes(r.id)))}</details>
 <button onclick="editNote(${i})">修改</button> <button onclick="deleteNote(${i})">删除</button></article>`,
   )
   .join("")}
 <h3>重点日记</h3>${rows.map((r, i) => (r.pinned ? refs([r]) + `<button onclick="data.rows[${i}].pinned=false;save();memories()">取消重点</button>` : "")).join("") || "在日记中选择「重点记忆」。"}<h3>事件与节点</h3><button onclick="historyView()">查看全部日记与提取依据</button>`,
  );
}
function deleteNote(i) {
  if (confirm("删除此条记忆并清除可能引用它的已保存对话？")) {
    data.memories.splice(i, 1);
    data.chats = [];
    save();
    memories();
  }
}
function editNote(i) {
  const m = data.memories[i],
    s = prompt("修改已确认记忆", m.text);
  if (s?.trim()) {
    m.text = s.trim();
    save();
    memories();
  }
}
function newNote() {
  const rows = data.rows.filter((r) => !r.excluded);
  modal(
    "添加语义笔记",
    `<form><select>${rows.map((r, i) => `<option value="${i}">${r.date} · ${esc(r.text.slice(0, 24))}</option>`).join("")}</select><textarea required placeholder="写下由这篇日记支持的观察"></textarea><button ${rows.length ? "" : "disabled"}>确认保存</button></form>`,
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    const [s, t] = e.target.elements;
    data.memories.unshift({
      id: Engine.uid(),
      kind: "语义",
      date: today(),
      sources: [rows[s.value].id],
      text: t.value,
      confirmed: true,
    });
    save();
    memories();
  };
}
function aliases() {
  const names = [
    ...new Set(data.rows.flatMap((r) => r.original.map((t) => t[0]))),
  ];
  modal(
    "实体与别名",
    `<p>仅调整图谱上的名称。原文和原始标签仍然保留，可以撤销。</p>
 <form class="row"><select aria-label="别名">${names.map((x) => `<option>${esc(x)}</option>`).join("")}</select> → <select aria-label="标准名称"></select><button>确认合并</button></form><p id="recommend"></p>
 ${data.aliases.map(([x, y], i) => `<div class="bar line">${esc(x)} → ${esc(y)} <button onclick="data.aliases.splice(${i},1);Engine.applyAliases(data);save();aliases()">撤销</button></div>`).join("")}`,
  );
  const f = $("form"),
    [a, b] = f.elements;
  a.onchange = () => {
    const list = Engine.suggest(a.value, names);
    $("#recommend").textContent = "相似建议 · " + (list.join("、") || "暂无");
    b.innerHTML = [...new Set([...list, ...names])]
      .filter((n) => n !== a.value)
      .map((n) => `<option>${esc(n)}</option>`)
      .join("");
  };
  a.onchange();
  f.onsubmit = (e) => {
    e.preventDefault();
    if (
      !b.value ||
      data.aliases.some(
        ([x, y]) => x === a.value || x === b.value || y === a.value,
      )
    )
      return alert("请选择不同名称，或先撤销已有映射。");
    data.aliases.push([a.value, b.value]);
    Engine.applyAliases(data);
    save();
    aliases();
  };
}
const modes = ["整理感受", "探索主题", "换个角度", "回顾时段", "梳理决策"];
function risk(q) {
  return Engine.risk(q);
}
function ask(chatIndex = -1) {
  let chat = structuredClone(
    data.chats[chatIndex] || { title: "新对话", turns: [] },
  );
  modal(
    "历史问答",
    `<div class="companion">
 <div class="threads"><button onclick="ask()">＋ 新对话</button>${data.chats
   .map((c, i) => ({ c, i }))
   .sort((a, b) => Number(!!b.c.star) - Number(!!a.c.star))
   .map(
     ({ c, i }) =>
       `<button onclick="ask(${i})">${c.star ? "★ " : ""}${esc(c.title)}</button>`,
   )
   .join("")}</div>
 <div class="talk"><div class="row"><select id="modeChat">${modes.map((t) => `<option>${t}</option>`).join("")}</select><small>${ai ? (provider === "ollama" ? "本机模型" : "自配端点") : "离线检索"} · ${data.noMemory ? tr("记忆已关", "Memory off") : tr("可查日记", "Eligible entries")} <span id="scopeCount"></span></small></div>
 <div id="searchRange" ${data.noMemory ? "hidden" : ""}><label>${tr("检索范围", "Search in")} <select id="scopeChat">
 <option value="visible">${tr("当前图谱", "Current graph")}</option><option value="7">${tr("最近 7 天", "Last 7 days")}</option><option value="30">${tr("最近 30 天", "Last 30 days")}</option><option value="pinned">${tr("仅重点日记", "Pinned only")}</option><option value="all">${tr("全部日记", "All entries")}</option></select></label>
 <small id="rangeInfo"></small></div>
 <div id="turns"></div><div id="live" class="prose" aria-live="polite"></div>
 <form><textarea maxlength="600" rows="3" required placeholder="想从哪段经历开始？"></textarea><div class="actions"><button class="primary">发送</button><button type="button" id="halt" disabled>停止</button><button type="button" id="retry">重新生成</button></div></form>
 <div class="actions"><button id="persist">保存对话</button><button id="fav">${chat.star ? "取消收藏" : "收藏对话"}</button><button id="forget">删除对话</button><button id="keep">保存为反思</button></div>
 <small>仅在主动保存或收藏后保留对话。生成内容可能有误，请核对原文。</small></div>
 <div id="basis"></div></div>`,
  );
  const f = $("form"),
    out = $("#live"),
    basis = $("#basis"),
    turns = $("#turns"),
    scope = $("#scopeChat");
  const scopedRows = () =>
    Memory.scope(Engine.allowed(data, data.rows), shown, scope.value);
  const context = new Set();
  function updateScope() {
    context.clear();
    const rows = scopedRows();
    $("#scopeCount").textContent = data.noMemory ? "" : String(rows.length);
    const days = scope.value === "7" || scope.value === "30";
    const latest = rows.reduce((end, r) => (r.date > end ? r.date : end), "");
    $("#rangeInfo").textContent =
      days && latest
        ? tr("截至 ", "Through ") + latest
        : tr("已排除受限日记", "Excluded entries stay private");
    basis.replaceChildren();
  }
  scope.onchange = updateScope;
  updateScope();
  const render = () => {
    turns.innerHTML = chat.turns
      .map(
        (t, i) =>
          `<div class="box">${esc(t.q)}</div><div class="prose">${md(t.a)}</div><button class="flat" data-turn="${i}">引用依据 · ${t.sources.length}</button>`,
      )
      .join("");
    turns.scrollTop = turns.scrollHeight;
  };
  const evidence = (t) => {
    basis.innerHTML =
      "<b>为什么引用</b>" +
      (t?.sources
        .map((id, i) => {
          const r = data.rows.find((r) => r.id === id && !r.excluded);
          return r
            ? `<details open><summary>[${i + 1}] ${esc(t.reasons?.[i] || "来源")}</summary>${refs([r])}</details>`
            : "";
        })
        .join("") || "<p>暂无引用</p>");
  };
  render();
  evidence(chat.turns.at(-1));
  turns.onclick = (e) => {
    if (e.target.dataset.turn) evidence(chat.turns[e.target.dataset.turn]);
  };
  async function run(q, retry = false) {
    if (!q || request) return;
    if (risk(q)) {
      out.textContent =
        "如果你现在有立即伤害自己的危险，请马上联系当地紧急服务，去有人陪伴的安全地点，并告诉一位可信任的人你需要帮助。这个应用不能提供紧急救援。";
      return;
    }
    const controller = new AbortController(),
      signal = controller.signal;
    request = controller;
    f.querySelector(".primary").disabled = true;
    $("#halt").disabled = false;
    out.textContent = "正在检索…";
    try {
      scope.disabled = true;
      const rows = scopedRows(),
        eligible = new Set(rows.map((r) => r.id));
      const hits = await recall(q, signal, rows);
      signal.throwIfAborted();
      const t = {
        q,
        a: "",
        sources: hits.map((h) => h.row.id),
        reasons: hits.map((h) =>
          [
            h.quote
              ? "本机复核 · " + h.quote
              : h.path.join(" → ") || "文本匹配",
            h.vector ? "向量相似" : "",
            h.row.pinned ? "重点" : "",
          ]
            .filter(Boolean)
            .join(" · "),
        ),
      };
      evidence(t);
      const selected = $("#modeChat").selectedIndex;
      const offline = () =>
        hits.length
          ? "找到 " +
            hits.length +
            " 篇相关日记。" +
            [
              "哪段话最能描述当时的感受？",
              "这些经历中有哪些共同的细节？",
              "还可能有哪些不同的解释？",
              "你希望保留什么观察？",
              "这些经历让你更看重哪些选择条件？",
            ][selected] +
            " " +
            hits.map((_, i) => "[" + (i + 1) + "]").join(" ")
          : "没有找到相关记录，可以补充具体事件或日期。";
      if (ai) {
        const payload = {
          provider,
          mode: modes[selected],
          question: q,
          previous: data.noMemory
            ? []
            : chat.turns
                .slice(retry ? -3 : -2, retry ? -1 : undefined)
                .filter(
                  (x) =>
                    context.has(x) && x.sources.every((id) => eligible.has(id)),
                )
                .map((x) => [x.q, x.a.slice(0, 300)]),
          rows: hits.map((h, i) => {
            const at = Math.max(0, h.row.text.indexOf(h.path.at(-1)) - 150);
            return {
              id: i + 1,
              date: h.row.date,
              text: h.row.text.slice(at, at + 650),
              path: h.path,
              links: h.links,
              note: h.note.slice(0, 200),
            };
          }),
        };
        try {
          const res = await fetch("/conversation", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
            signal,
          });
          if (!res.ok) throw Error();
          for await (const chunk of res.body.pipeThrough(
            new TextDecoderStream(),
          )) {
            t.a += chunk;
            out.textContent = t.a;
          }
          if (!t.a || !Engine.validCitations(t.a, hits.length)) throw Error();
        } catch {
          signal.throwIfAborted();
          t.a = "模型或引用校验不可用。" + offline();
        }
      } else t.a = offline();
      if (!dlg.open || !out.isConnected || signal.aborted) return;
      if (retry) context.delete(chat.turns.pop());
      context.add(t);
      chat.turns.push(t);
      chat.title = chat.turns[0].q.slice(0, 18);
      out.textContent = "";
      f.elements[0].value = "";
      render();
    } catch {
      out.textContent = "已停止，未保存本次回答。";
    } finally {
      if (request === controller) request = null;
      if (f.isConnected) {
        scope.disabled = false;
        f.querySelector(".primary").disabled = false;
        f.querySelector("#halt").disabled = true;
      }
    }
  }
  f.onsubmit = (e) => {
    e.preventDefault();
    run(f.elements[0].value.trim());
  };
  $("#halt").onclick = () => request?.abort();
  $("#retry").onclick = () =>
    chat.turns.length
      ? run(chat.turns.at(-1).q, true)
      : toast("先发送一条问题");
  const persist = () => {
    if (!chat.turns.length) return toast("请先提问");
    if (chatIndex < 0) {
      data.chats.unshift(chat);
      chatIndex = 0;
    } else data.chats[chatIndex] = chat;
    if (save()) ask(chatIndex);
  };
  $("#persist").onclick = persist;
  $("#fav").onclick = () => {
    chat.star = !chat.star;
    persist();
  };
  $("#forget").onclick = () => {
    if (confirm("删除该对话？")) {
      if (chatIndex >= 0) data.chats.splice(chatIndex, 1);
      save();
      ask();
    }
  };
  $("#keep").onclick = () => {
    const t = chat.turns.at(-1);
    if (!t?.sources.length) return toast("需要带来源的回答");
    const text = prompt("确认或修正这段反思后保存", t.a);
    if (text?.trim()) {
      data.memories.unshift({
        id: Engine.uid(),
        kind: "反思",
        date: today(),
        text,
        sources: t.sources,
        confirmed: true,
      });
      save();
      toast("已保存反思");
    }
  };
}
