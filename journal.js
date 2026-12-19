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
function historyView(related = false, focusId) {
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
          }) => `<article class="entry" data-entry="${i}"><div class="bar"><b>${r.date} ${esc(r.time || "")}</b><small>${r.updated ? "编辑于 " + esc(r.updated.slice(0, 10)) : ""} ${r.text.length} 字</small></div><div class="prose">${md(r.text)}</div>
 <small>${esc((r.labels || []).map((l) => "#" + l).join(" "))}</small>
 <details><summary>节点与依据 · ${r.entities.length} 项</summary>${r.entities.map((t) => `<div>${esc(t.label)} · ${types[t.type]} · ${esc(t.source)} · ${t.confirmed ? "已核对" : "旧记录"} · ${t.start >= 0 ? "原文 " + (t.start + 1) + "–" + t.end : "用户补充"}</div>`).join("")}${(r.relations || []).map((l) => `<p>${esc(l.kind)} · ${esc(l.quote)}</p>`).join("")}</details>
 <div class="actions"><button data-id="${i}" data-action="0">${tr("编辑", "Edit")}</button><button data-id="${i}" data-action="1">${r.favorite ? tr("取消收藏", "Unfavorite") : tr("收藏", "Favorite")}</button>
 ${r.top || r.pinned || r.excluded ? `<small>${[r.top && tr("已置顶", "Top"), r.pinned && tr("重点", "Pinned"), r.excluded && tr("禁止检索", "Excluded")].filter(Boolean).join(" · ")}</small>` : ""}
 <details class="entryMore"><summary>${tr("更多", "More")}</summary>${[r.top ? "取消置顶" : "置顶", r.pinned ? "取消重点" : "重点记忆", r.excluded ? "恢复检索" : "禁止检索", "删除"].map((name, k) => `<button data-id="${i}" data-action="${k + 2}">${name}</button>`).join("")}</details></div></article>`,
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
  if (focusId) {
    const idx = data.rows.findIndex((r) => r.id === focusId);
    const selected = $('[data-entry="' + idx + '"]');
    if (selected) {
      selected.classList.add("reading");
      selected.scrollIntoView({ block: "center" });
    }
  }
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
    `<div id="paperBar"><small>${esc(initial.date || today())}</small><select id="paperStyle" aria-label="${tr("写作排版", "Writing style")}"><option value="book">${tr("宋体 · 标准", "Serif")}</option><option value="large">${tr("宋体 · 大字", "Large serif")}</option><option value="plain">${tr("黑体 · 紧凑", "Sans")}</option></select></div>
 <div class="row">
 ${entry ? "" : `<select aria-label="切换草稿" id="drafts"><option disabled ${draft ? "" : "selected"}>新草稿</option>${list.map((x, i) => `<option value="${i}" ${x.id === id ? "selected" : ""}>${esc(x.name || x.body.trim().slice(0, 20) || "未命名")} · ${esc(x.date || "")}</option>`).join("")}</select><button id="addDraft">＋ 新草稿</button>`}
 </div>
 <form id="editor"><input name="draftName" maxlength="60" placeholder="草稿名称（选填）" aria-label="草稿名称" value="${esc(draft?.name || "")}"><div class="row"><input name="date" aria-label="日期" type="date" required value="${esc(initial.date || today())}"><input name="time" aria-label="时间" type="time" value="${esc(initial.time || new Date().toTimeString().slice(0, 5))}"><small>${demo ? "仅修改虚构示例" : temporary ? "临时空间" : "个人空间"}</small></div>
 <textarea name="text" rows="6" aria-label="${tr("日记正文", "Journal entry")}" placeholder="${tr("写下此刻的想法…", "What’s on your mind?")}">${esc(initial.body ?? initial.text ?? "")}</textarea>
 <div class="bar"><small id="counter"></small><button type="button" id="focusWrite" aria-pressed="false">${tr("专注写作", "Focus")}</button><button type="button" id="previewMd">预览</button></div><div class="prose" id="markdown" hidden></div>
<div class="editorOptions"><details><summary>${tr("标签与每日记录", "Tags and check-in")}</summary> <input name="labels" placeholder="自定义标签，用逗号分开" value="${esc((initial.labels || []).join(", "))}">
 <div class="checkins">${checks.map((t, i) => `<label>${t}<input name="c${i}" maxlength="150" value="${esc(initial.check?.[i] || "")}"></label>`).join("")}</div>
</details> ${entry ? "" : `<details id="fileOptions"><summary>${tr("从文件导入", "Import files")}</summary><label>导入 TXT、Obsidian / Notion Markdown 或 ChatGPT conversations.json<input type="file" accept=".txt,.md,.markdown,.json" multiple><small>总计最多 3 MB，每篇 6000 字。只提取当前对话分支的用户文字，日期按 UTC。导入后默认禁止模型分析和检索。</small></label></details>`}
</div>
 <label><input type="checkbox" name="skip" ${initial.excluded ? "checked" : ""}> 禁止此篇参与模型分析及检索</label>
 <div class="bar editorBottom"><button type="button" id="discard">丢弃草稿</button><button class="primary">核对节点</button></div><p role="status"></p></form>`,
  );
  const f = $("#editor"),
    field = (k) => f.elements.namedItem(k);
  const focus = $("#focusWrite"),
    paper = $("#paperStyle");
  paper.value = getSpace("mgPaper") || "book";
  dlg.dataset.paper = paper.value;
  paper.onchange = () => {
    dlg.dataset.paper = paper.value;
    putSpace("mgPaper", paper.value);
    field("text").focus();
  };
  function focusWriting(active) {
    dlg.classList.toggle("writing", active);
    $("#paperBar small").textContent = field("date").value;
    focus.setAttribute("aria-pressed", String(active));
    focus.textContent = active
      ? tr("退出专注", "Exit focus")
      : tr("专注写作", "Focus");
    field("text").focus({ preventScroll: true });
    dlg.scrollTop = 0;
  }
  focus.onclick = () => focusWriting(!dlg.classList.contains("writing"));
  dlg.oncancel = (e) => {
    if (dlg.classList.contains("writing")) {
      e.preventDefault();
      focusWriting(false);
    }
  };
  field("text").focus({ preventScroll: true });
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
    if (!$("#markdown").hidden)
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
  f.oninput = (event) => {
    if (event.target.type === "file") return;
    dirty = true;
    count("编辑中");
    clearTimeout(timer);
    timer = setTimeout(flush, 350);
  };
  f.onchange = (event) => {
    if (event.target.type !== "file") f.flushDraft();
  };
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
    if (field("text").hidden)
      $("#markdown").innerHTML = md(field("text").value);
  };
  const file = f.querySelector("[type=file]");
  if (file)
    file.onchange = async () => {
      const files = [...file.files],
        msg = f.querySelector("p");
      file.value = "";
      if (!files.length) return;
      if (files.reduce((n, x) => n + x.size, 0) > 3000000) {
        msg.textContent = tr(
          "总计超过 3 MB，请分批选择。",
          "Select up to 3 MB at a time.",
        );
        return;
      }
      f.flushDraft();
      const date = field("date").value || today();
      const controls = f.previousElementSibling;
      f.inert = controls.inert = true;
      msg.textContent = tr("正在读取…", "Reading…");
      try {
        const parsed = await Promise.allSettled(
          files.map(async (x) => Studio.fromFile(x.name, await x.text())),
        );
        const chunks = parsed.flatMap((x) =>
          x.status === "fulfilled" ? x.value : [],
        );
        const errors = files
          .filter((_, i) => parsed[i].status === "rejected")
          .map((x) => x.name);
        if (!f.isConnected || !dlg.open || locked) return;
        msg.textContent = "";
        if (!chunks.length) throw Error();
        previewImport(
          f,
          controls,
          Engine.planImport(chunks, data, date),
          date,
          field("time").value,
          errors,
        );
      } catch {
        msg.textContent = tr(
          "请检查文件格式和内容。草稿未改动。",
          "Check file format and content. Your draft is unchanged.",
        );
      } finally {
        f.inert = controls.inert = false;
      }
    };
  f.onsubmit = async (e) => {
    e.preventDefault();
    flush();
    const d = read(),
      submit = f.querySelector(".primary"),
      msg = f.querySelector("p");
    submit.disabled = true;
    f.inert = true;
    if (!entry) f.previousElementSibling.inert = true;
    try {
      const drafts = [],
        parts = entry ? [d] : Engine.splitDraft(d.body, d.date);
      for (const { body, date } of parts) {
        if (!dlg.open || !f.isConnected) return;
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
          date,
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
      f.inert = false;
      if (!entry && f.isConnected) f.previousElementSibling.inert = false;
    }
  };
}
function previewImport(form, controls, items, date, time, errors) {
  const panel = document.createElement("section"),
    size = 6;
  panel.id = "importPanel";
  controls.hidden = form.hidden = true;
  form.before(panel);
  const duplicates = items.filter((x) => x.duplicate).length,
    invalid = items.filter((x) => x.invalid).length;
  const pages = Math.ceil(items.length / size);
  let page = 0;
  panel.innerHTML = `<h3>${tr("导入预览", "Import preview")} · ${items.length}</h3>
  ${errors.length ? `<details id="importErrors"><summary>${tr("已跳过文件", "Skipped files")} · ${errors.length}</summary>${tr("请检查格式和内容。", "Check file format and content.")}<br>${errors.map(esc).join("<br>")}</details>` : ""}
  <small>${tr("疑似重复", "Possible duplicates")} ${duplicates} · ${tr("无法导入", "Invalid")} ${invalid} · ${tr("同日同文默认跳过，可手动勾选。", "Same date and text are skipped unless selected.")}</small>
  <div class="actions"><button id="uniqueOnly">${tr("选择全部新内容", "Select new entries")}</button><button id="clearImport">${tr("清空选择", "Clear selection")}</button></div>
  <div id="entriesPreview"></div>
  <div class="bar" ${pages <= 1 ? "hidden" : ""}><button id="prevBatch">${tr("上一页", "Previous")}</button><small id="batchPage"></small><button id="nextBatch">${tr("下一页", "Next")}</button></div>
  <p>${tr("选中内容会单独存为新草稿，默认不参与模型分析和检索。", "Creates a separate draft excluded from model analysis and retrieval by default.")}</p>
  <div class="bar"><button id="cancelImport">${tr("取消", "Cancel")}</button><button class="primary" id="applyImport"></button></div>`;
  const apply = $("#applyImport"),
    list = $("#entriesPreview");
  function update() {
    const count = items.filter((x) => x.selected).length;
    apply.disabled = !count;
    apply.textContent = tr("新建草稿", "Create draft") + " · " + count;
  }
  function renderPage() {
    const start = page * size;
    list.innerHTML = items
      .slice(start, start + size)
      .map(
        (x, i) =>
          `<label><input type="checkbox" data-index="${start + i}" ${x.selected ? "checked" : ""} ${x.invalid ? "disabled" : ""}><span><small>${esc(x.date)} · ${x.body.length} ${tr("字", "chars")} ${x.invalid ? tr("· 需 1–6000 字及有效日期", "· Check length (1–6000) and date") : x.duplicate ? tr("· 疑似重复", "· Possible duplicate") : ""}</small><span>${esc(x.body.slice(0, 90))}${x.body.length > 90 ? "…" : ""}</span></span></label>`,
      )
      .join("");
    $("#batchPage").textContent = page + 1 + " / " + pages;
    $("#prevBatch").disabled = page === 0;
    $("#nextBatch").disabled = page >= pages - 1;
    update();
  }
  list.onchange = ({ target }) => {
    items[target.dataset.index].selected = target.checked;
    update();
  };
  $("#uniqueOnly").onclick = () => {
    items.forEach((x) => (x.selected = !x.duplicate && !x.invalid));
    renderPage();
  };
  $("#clearImport").onclick = () => {
    items.forEach((x) => (x.selected = false));
    renderPage();
  };
  $("#prevBatch").onclick = () => {
    page--;
    renderPage();
  };
  $("#nextBatch").onclick = () => {
    page++;
    renderPage();
  };
  $("#cancelImport").onclick = () => {
    panel.remove();
    form.hidden = controls.hidden = false;
    form.querySelector("[type=file]").focus();
  };
  apply.onclick = () => {
    if (locked || !dlg.open || !form.isConnected) return;
    const selected = items.filter((x) => x.selected && !x.invalid);
    if (!selected.length) return;
    const id = Engine.uid();
    Engine.putDraft(data, {
      id,
      entryId: null,
      date,
      time,
      name: tr("导入", "Import") + " · " + selected.length,
      labels: [],
      check: [],
      excluded: true,
      body: selected.map((x) => "@" + x.date + "\n" + x.body).join("\n---\n"),
    });
    const ok = commitData();
    compose(null, id);
    if (!ok)
      $("#editor p").textContent = tr(
        "暂存失败，请先备份。",
        "Draft not saved. Back up first.",
      );
  };
  renderPage();
  dlg.scrollTop = 0;
  $("#uniqueOnly").focus();
}
function reviewEntries(rows, entry, draftId) {
  modal(
    "核对节点",
    `<p>每行填写「名称 分类」，也可以留空。请核对原文，删除不贴切的推测。</p><small>${types.join(" / ")}</small><form id="review">${rows.map((r, i) => `<div class="box">${r.date} · ${esc(r.source)}<br>${esc(r.text)}</div><textarea rows="4" data-n="${i}">${esc(r.tags.map(([n, t]) => n + " " + types[t]).join("\n"))}</textarea>${r.relations.map((l, j) => `<label><input type="checkbox" data-rel="${i}-${j}"> 确认候选关系 ${l.kind} · ${esc(l.quote)}</label>`).join("")}`).join("")}<button type="button">返回编辑</button> <button class="primary">确认保存</button><p role="status"></p></form>`,
  );
  $("#review button").onclick = () => compose(entry, draftId);
  const review = $("#review");
  review.onsubmit = async (e) => {
    e.preventDefault();
    if (review.inert) return;
    let saving = false;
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
      const candidate = structuredClone(data);
      if (entry) {
        if (!confirm("更新原文并清理引用它的已保存对话和派生记忆？")) return;
        const i = candidate.rows.findIndex((r) => r.id === entry.id);
        if (i < 0) throw Error("找不到原文");
        candidate.rows[i] = next[0];
        Engine.purge(candidate, entry.id);
      } else candidate.rows = next.concat(candidate.rows);
      Engine.applyAliases(candidate);
      Engine.dropDraft(candidate, draftId);
      saving = true;
      review.inert = true;
      review.querySelector("p").textContent = tr("保存中…", "Saving…");
      if (!(await storeReview(candidate, review))) return;
      initPeriod();
      comparison = null;
      build();
      dlg.close();
      toast((temporary ? "已暂存 " : "已保存 ") + next.length + " 篇");
    } catch (err) {
      review.querySelector("p").textContent = saving
        ? err.name === "Error"
          ? err.message
          : tr(
              "保存失败，草稿已保留。请检查存储空间后重试。",
              "Save failed. Draft retained. Check storage and retry.",
            )
        : err.message + "，请检查重复标签、类别与原文。";
    } finally {
      review.inert = false;
    }
  };
}
