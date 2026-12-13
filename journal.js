const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
function md(s) {
  return esc(s)
    .replace(/^#{1,3} (.+)$/gm, '<b class="headline">$1</b>')
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
    .replace(/^[-*] /gm, "• ")
    .replace(/\n/g, "<br>");
}
function historyView(related = false) {
  modal(
    related ? sel + " · 相关日记" : "全部日记",
    `<div class="row"><input type="search" id="find" placeholder="搜索正文、节点、标签"><select id="order"><option>按日期</option><option>最近编辑</option><option>收藏</option></select><button id="calToggle">日历</button><button id="newEntry" class="primary">写日记</button></div><div id="cal"></div><div id="entries"></div>`,
  );
  let month = data.rows[0]?.date.slice(0, 7) || today().slice(0, 7),
    date = "",
    calendar = false;
  const render = () => {
    const query = $("#find").value.trim().toLowerCase(),
      order = $("#order").selectedIndex;
    const list = data.rows
      .map((r, i) => ({ r, i }))
      .filter(
        ({ r }) =>
          (!related ||
            (shown.includes(r) && r.tags.some((t) => t[0] === sel))) &&
          (order !== 2 || r.favorite) &&
          [r.text, ...r.tags.map((t) => t[0]), ...(r.labels || [])]
            .join(" ")
            .toLowerCase()
            .includes(query),
      );
    if (calendar) {
      const start = day(month + "-01"),
        length = new Date(
          Date.UTC(+month.slice(0, 4), +month.slice(5), 0),
        ).getUTCDate();
      $("#cal").innerHTML =
        `<input type="month" value="${month}"><div class="calendar">${[..."一二三四五六日"].map((t) => "<small>" + t + "</small>").join("")}${"<i></i>".repeat((((start + 3) % 7) + 7) % 7)}${Array.from(
          { length },
          (_, i) => {
            const d = iso(start + i),
              n = list.filter((x) => x.r.date === d).length;
            return `<button data-date="${d}" class="${date === d ? "active" : ""}" ${n ? "" : "disabled"}>${i + 1}<small>${n || ""}</small></button>`;
          },
        ).join("")}</div>`;
      $("#cal input").onchange = (e) => {
        if (e.target.value) {
          month = e.target.value;
          date = "";
          render();
        }
      };
      $("#cal").onclick = (e) => {
        const d = e.target.closest("button")?.dataset.date;
        if (d) {
          date = d === date ? "" : d;
          render();
        }
      };
    } else $("#cal").innerHTML = "";
    const filtered = list.filter(
      ({ r }) =>
        !calendar || (date ? r.date === date : r.date.startsWith(month)),
    );
    filtered.sort(
      ({ r: a }, { r: b }) =>
        Number(!!b.top) - Number(!!a.top) ||
        (order === 1
          ? (b.updated || "").localeCompare(a.updated || "")
          : (b.date + (b.time || "")).localeCompare(a.date + (a.time || ""))),
    );
    $("#entries").innerHTML =
      `<small>${filtered.length} 篇记录</small>` +
      filtered
        .map(
          ({
            r,
            i,
          }) => `<article class="entry"><div class="bar"><b>${r.date} ${esc(r.time || "")}</b><small>${r.updated ? "编辑于 " + esc(r.updated.slice(0, 10)) : ""} ${r.text.length} 字</small></div><div class="prose">${md(r.text)}</div>
 <small>${esc((r.labels || []).map((l) => "#" + l).join(" "))}</small>
 <details><summary>节点与依据 · ${r.entities.length} 项</summary>${r.entities.map((t) => `<div>${esc(t.label)} · ${types[t.type]} · ${esc(t.source)} · ${t.confirmed ? "已核对" : "旧记录"} · ${t.start >= 0 ? "原文 " + (t.start + 1) + "–" + t.end : "用户补充"}</div>`).join("")}${(r.relations || []).map((l) => `<p>${esc(l.kind)} · ${esc(l.quote)}</p>`).join("")}</details>
 <div class="actions">${["编辑", r.favorite ? "已收藏" : "收藏", r.top ? "取消置顶" : "置顶", r.pinned ? "取消重点" : "重点记忆", r.excluded ? "恢复检索" : "禁止检索", "删除"].map((name, k) => `<button data-id="${i}" data-action="${k}">${name}</button>`).join("")}</div></article>`,
        )
        .join("") +
      (!filtered.length ? "<p>没有匹配记录。</p>" : "");
  };
  $("#entries").onclick = (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const i = +btn.dataset.id,
      k = +btn.dataset.action,
      r = data.rows[i];
    if (k === 0) return compose(r);
    if (k === 5) {
      if (!confirm("删除日记及引用它的记忆和已保存对话？")) return;
      data.rows.splice(i, 1);
      Engine.purge(data, r.id);
      initPeriod();
    } else {
      const key = ["", "favorite", "top", "pinned", "excluded"][k];
      if (
        key === "excluded" &&
        !r.excluded &&
        !confirm("禁止检索并移除引用这篇日记的派生记忆与已保存对话？")
      )
        return;
      r[key] = !r[key];
      if (key === "excluded" && r.excluded) Engine.purge(data, r.id);
    }
    comparison = null;
    save();
    render();
  };
  $("#find").oninput = $("#order").onchange = render;
  $("#newEntry").onclick = () => compose();
  $("#calToggle").onclick = (e) => {
    calendar = !calendar;
    e.target.textContent = calendar ? "列表" : "日历";
    render();
  };
  render();
}
const checks = ["情绪", "精力", "压力", "睡眠", "重要事件", "需要"];
function compose(entry, draftId) {
  if (demo && !entry) {
    const requested = ai;
    startSpace("mine");
    if (demo) return;
    if (requested) toast("已切至个人空间，模型权限已重置");
  }
  const base = entry || {},
    entryId = base.id ?? null;
  const list = data.drafts.filter((x) => x.entryId === entryId);
  const draft = draftId ? list.find((x) => x.id === draftId) : list[0];
  const id = draft?.id || draftId || Engine.uid();
  const initial = draft || base;
  modal(
    entry ? "编辑日记" : "写日记",
    `<div class="row">
 ${entry ? "" : `<select aria-label="切换草稿" id="drafts"><option disabled ${draft ? "" : "selected"}>新草稿</option>${list.map((x, i) => `<option value="${i}" ${x.id === id ? "selected" : ""}>${esc(x.name || x.body.trim().slice(0, 20) || "未命名")} · ${esc(x.date || "")}</option>`).join("")}</select><button id="addDraft">＋ 新草稿</button>`}
 </div>
 <form id="editor"><input name="draftName" maxlength="60" placeholder="草稿名称（选填）" aria-label="草稿名称" value="${esc(draft?.name || "")}"><div class="row"><input name="date" aria-label="日期" type="date" required value="${esc(initial.date || today())}"><input name="time" aria-label="时间" type="time" value="${esc(initial.time || new Date().toTimeString().slice(0, 5))}"><small>${demo ? "仅修改虚构示例" : temporary ? "临时空间" : "个人空间"}</small></div>
 <input name="labels" placeholder="自定义标签，用逗号分开" value="${esc((initial.labels || []).join(", "))}">
 <details><summary>每日记录 · 可跳过</summary><div class="checkins">${checks.map((t, i) => `<label>${t}<input name="c${i}" maxlength="150" value="${esc(initial.check?.[i] || "")}"></label>`).join("")}</div></details>
 <textarea name="text" rows="8" placeholder="自由书写，支持 Markdown 标题、粗体与列表">${esc(initial.body ?? initial.text ?? "")}</textarea>
 <div class="bar"><small id="counter"></small><button type="button" id="previewMd">预览</button></div><div class="prose" id="markdown" hidden></div>
 ${entry ? "" : '<label>导入 TXT、Obsidian / Notion Markdown 或 ChatGPT conversations.json<input type="file" accept=".txt,.md,.markdown,.json" multiple><small>总计最多 3 MB，每篇 6000 字。只提取当前对话分支的用户文字，日期按 UTC。导入后默认禁止模型分析和检索。</small></label>'}
 <label><input type="checkbox" name="skip" ${initial.excluded ? "checked" : ""}> 禁止此篇参与模型分析及检索</label>
 <div class="bar"><button type="button" id="discard">丢弃草稿</button><button class="primary">核对节点</button></div><p role="status"></p></form>`,
  );
  const f = $("#editor"),
    field = (k) => f.elements.namedItem(k);
  function read() {
    return {
      id,
      date: field("date").value,
      time: field("time").value,
      labels: field("labels")
        .value.split(/[,，]/)
        .map((x) => x.trim())
        .filter(Boolean),
      body: field("text").value,
      excluded: field("skip").checked,
      check: checks.map((_, i) => field("c" + i).value.trim()),
    };
  }
  function count(s) {
    $("#counter").textContent = field("text").value.length + " 字 · " + s;
    $("#markdown").innerHTML = md(field("text").value);
  }
  count(draft ? "已恢复草稿" : "自动保存草稿");
  let timer,
    dirty = false;
  const flush = () => {
    clearTimeout(timer);
    if (!f.isConnected || locked) return;
    dirty = false;
    const item = { ...read(), entryId, name: field("draftName").value.trim() };
    Engine.putDraft(data, item);
    if (!entry) {
      const select = $("#drafts");
      let index = list.findIndex((x) => x.id === id);
      if (index < 0) {
        index = list.push(item) - 1;
        select.add(new Option("", String(index)));
      }
      select.options[index + 1].textContent =
        (item.name || item.body.trim().slice(0, 20) || "未命名") +
        " · " +
        item.date;
      select.value = String(index);
    }
    count(
      commitData()
        ? temporary
          ? "仅内存"
          : session
            ? "正在加密"
            : "草稿已暂存"
        : "保存失败",
    );
    if (session)
      pending.then(() => {
        if (f.isConnected && !dirty)
          count(writeFailed ? "保存失败" : "已加密暂存");
      });
  };
  f.flushDraft = () => {
    if (dirty) flush();
  };
  if (!entry) {
    $("#addDraft").onclick = () => {
      f.flushDraft();
      compose(null, Engine.uid());
    };
    $("#drafts").onchange = (e) => {
      const next = list[Number(e.target.value)].id;
      f.flushDraft();
      compose(null, next);
    };
  }
  f.oninput = () => {
    dirty = true;
    count("编辑中");
    clearTimeout(timer);
    timer = setTimeout(flush, 350);
  };
  f.onchange = f.flushDraft;
  $("#discard").onclick = () => {
    clearTimeout(timer);
    dirty = false;
    Engine.dropDraft(data, id);
    commitData();
    dlg.close();
  };
  $("#previewMd").onclick = () => {
    $("#markdown").hidden = !$("#markdown").hidden;
    field("text").hidden = !$("#markdown").hidden;
  };
  const file = f.querySelector("[type=file]");
  if (file)
    file.onchange = async (e) => {
      const files = [...file.files];
      if (files.reduce((n, x) => n + x.size, 0) > 3000000)
        return alert("请分批导入");
      let chunks;
      try {
        chunks = (
          await Promise.all(
            files.map(async (x) => Studio.fromFile(x.name, await x.text())),
          )
        ).flat();
        if (!chunks.length) return;
      } catch {
        if (f.isConnected)
          f.querySelector("p").textContent =
            "文件格式不支持或内容不完整，未修改草稿。";
        return;
      }
      if (f.isConnected && dlg.open) {
        field("skip").checked = true;
        f.querySelector("p").textContent =
          "已载入 " + chunks.length + " 段文字，请检查内容和日期后再核对节点。";
        field("text").value = [field("text").value, ...chunks]
          .filter(Boolean)
          .join("\n---\n");
        flush();
      }
    };
  f.onsubmit = async (e) => {
    e.preventDefault();
    flush();
    const d = read(),
      submit = f.querySelector(".primary"),
      msg = f.querySelector("p");
    submit.disabled = true;
    try {
      const drafts = [],
        parts = entry ? [d.body] : d.body.split(/\n---\r?\n/);
      for (const part of parts) {
        if (!dlg.open || !f.isConnected) return;
        const prefix = !entry && part.match(/^@(\d{4}-\d\d-\d\d)\r?\n/);
        const body =
          prefix && Engine.dateOK(prefix[1])
            ? part.slice(prefix[0].length)
            : part;
        const text = [
          body,
          ...d.check.map((v, i) => (v ? checks[i] + "：" + v : "")),
        ]
          .filter(Boolean)
          .join("\n")
          .trim();
        if (!text || text.length > 6000)
          throw Error("每篇请填写 1 到 6000 字。");
        const r = {
          ...base,
          ...d,
          body,
          text,
          date: prefix && Engine.dateOK(prefix[1]) ? prefix[1] : d.date,
          id: entry ? entry.id : Engine.uid(),
          updated: new Date().toISOString(),
          source: "词表",
        };
        msg.textContent =
          "分析中 " + (drafts.length + 1) + " / " + parts.length;
        if (entry && text === entry.text) {
          r.tags = entry.original;
          r.source = "已有标签";
        } else {
          r.tags = Engine.infer(text);
          if (ai && !r.excluded) {
            try {
              r.tags = Engine.resolve(text, (await model({ text })).tags);
              r.source = "AI 建议";
            } catch {
              r.source = "模型不可用或证据不足，已使用词表";
            }
          }
        }
        r.original = r.tags;
        r.entities = Engine.entities(r, r.source);
        r.relations = Engine.proposals(r);
        drafts.push(r);
      }
      if (dlg.open && f.isConnected) reviewEntries(drafts, entry, id);
    } catch (err) {
      msg.textContent = err.message;
    } finally {
      submit.disabled = false;
    }
  };
}
function reviewEntries(rows, entry, draftId) {
  modal(
    "核对节点",
    `<p>每行填写「名称 分类」，也可以留空。请核对原文，删除不贴切的推测。</p><small>${types.join(" / ")}</small><form id="review">${rows.map((r, i) => `<div class="box">${r.date} · ${esc(r.source)}<br>${esc(r.text)}</div><textarea rows="4" data-n="${i}">${esc(r.tags.map(([n, t]) => n + " " + types[t]).join("\n"))}</textarea>${r.relations.map((l, j) => `<label><input type="checkbox" data-rel="${i}-${j}"> 确认候选关系 ${l.kind} · ${esc(l.quote)}</label>`).join("")}`).join("")}<button type="button">返回编辑</button> <button class="primary">确认保存</button><p role="status"></p></form>`,
  );
  $("#review button").onclick = () => compose(entry, draftId);
  $("#review").onsubmit = (e) => {
    e.preventDefault();
    try {
      const next = rows.map((r, i) => {
        const tags = $('[data-n="' + i + '"]')
          .value.split("\n")
          .map((x) => x.trim())
          .filter(Boolean)
          .map((x) => {
            const [label, t, ...more] = x.split(/\s+/);
            if (more.length) throw Error("请检查空格");
            return [label, types.indexOf(t)];
          });
        Engine.validateTags(tags, r.text, false);
        const n = { ...r, tags, original: tags };
        n.entities = Engine.entities(n, "用户").map((x) => ({
          ...x,
          confirmed: true,
        }));
        n.relations = r.relations
          .filter((l, j) => $('[data-rel="' + i + "-" + j + '"]').checked)
          .map((l) => {
            Engine.checkRelation(l, n);
            return { ...l, confirmed: true };
          });
        return n;
      });
      if (entry) {
        if (!confirm("更新原文并清理引用它的已保存对话和派生记忆？")) return;
        data.rows[data.rows.indexOf(entry)] = next[0];
        Engine.purge(data, entry.id);
      } else data.rows.unshift(...next);
      Engine.applyAliases(data);
      Engine.dropDraft(data, draftId);
      initPeriod();
      comparison = null;
      if (save()) {
        dlg.close();
        const notify = () => {
          if (!writeFailed)
            toast((temporary ? "已暂存 " : "已保存 ") + next.length + " 篇");
        };
        if (session) pending.then(notify);
        else notify();
      }
    } catch (err) {
      $("#review p").textContent =
        err.message + "，请检查重复标签、类别与原文。";
    }
  };
}
