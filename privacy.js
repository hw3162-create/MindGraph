let writeFailed = false,
  session = null,
  pending = Promise.resolve(),
  writing = 0,
  lockTimer,
  temporary = false,
  locked = false;
const jsonFile = (obj, name) =>
  download(
    new Blob([JSON.stringify(obj)], { type: "application/json" }),
    name + ".json",
  );
function commitData(erase = false) {
  if (locked) return false;
  if (temporary) return true;
  const raw = JSON.stringify(data);
  let current;
  try {
    current = getSpace(storageKey);
  } catch {
    writeFailed = true;
    alert("无法连接本地存储，请保留窗口并导出备份。");
    return false;
  }
  if (current !== saved) {
    writeFailed = true;
    alert("另一个窗口修改了记录。请先导出当前内容，再刷新核对。");
    return false;
  }
  if (!session) {
    try {
      putSpace(storageKey, raw, erase);
      saved = raw;
      writeFailed = false;
      return true;
    } catch {
      writeFailed = true;
      alert("容量不足，尚未保存。请导出当前内容。");
      return false;
    }
  }
  const key = session,
    space = storageKey;
  writing++;
  pending = pending
    .then(async () => {
      const blob = await Vault.seal(raw, key);
      if (getSpace(space) !== saved) throw Error("冲突");
      const text = JSON.stringify(blob);
      putSpace(space, text, erase);
      saved = text;
      writeFailed = false;
    })
    .catch(() => {
      writeFailed = true;
      alert("加密保存失败。请立即导出备份，刷新前的修改可能丢失。");
    })
    .finally(() => writing--);
  return true;
}
// Keep the original rows and draft available until storage acknowledges the review.
function storeReview(candidate, form) {
  const owner = data,
    key = session,
    space = storageKey;
  const active = () =>
    form.isConnected &&
    dlg.open &&
    !locked &&
    data === owner &&
    session === key &&
    storageKey === space;
  writing++;
  const task = pending
    .then(async () => {
      if (!active()) return false;
      if (!temporary) {
        const raw = JSON.stringify(candidate);
        const value = key ? JSON.stringify(await Vault.seal(raw, key)) : raw;
        if (!active()) return false;
        if (getSpace(space) !== saved)
          throw Error(
            tr(
              "另一窗口已修改记录。请导出备份再刷新。",
              "Another window changed this journal. Back up before reloading.",
            ),
          );
        putSpace(space, value);
        saved = value;
        writeFailed = false;
      }
      data = candidate;
      return true;
    })
    .finally(() => writing--);
  pending = task.catch(() => {});
  return task;
}
function save(erase = false) {
  if (!commitData(erase === true)) return false;
  build();
  return true;
}
window.addEventListener("beforeunload", (e) => {
  $("#editor")?.flushDraft?.();
  if (writing || writeFailed) {
    e.preventDefault();
    e.returnValue = "";
  }
});
dlg.addEventListener("cancel", (e) => {
  if (!data) e.preventDefault();
});
dlg.addEventListener("close", () => {
  if (!dlg.open) $("#editor")?.flushDraft?.();
});
function lock() {
  if (!session || locked) return;
  $("#editor")?.flushDraft?.();
  document.documentElement.classList.add("covered");
  locked = true;
  abortChat();
  pending.then(async () => {
    if (!writeFailed) return location.reload();
    // Don't reload over edits which have not reached storage.
    const gate = document.createElement("dialog");
    gate.style.visibility = "visible";
    gate.innerHTML =
      '<form><h2>已锁定 · 尚有未保存内容</h2><p>请解锁后导出备份，或下载当前密文。刷新可能丢失修改。</p><input required type="password" aria-label="本地口令" autocomplete="current-password"><button>解锁</button><button id="rescue" type="button">下载未保存密文</button><p role="status"></p></form>';
    gate.oncancel = (e) => e.preventDefault();
    document.body.append(gate);
    gate.showModal();
    const f = gate.querySelector("form");
    f.onsubmit = (e) => e.preventDefault();
    const blob = await Vault.seal(JSON.stringify(data), session);
    gate.querySelector("#rescue").onclick = () =>
      jsonFile(blob, "mindgraph-recovery");
    f.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await Vault.open(
          blob,
          await Vault.derive(f.elements[0].value, blob.salt),
        );
        gate.close();
        gate.remove();
        locked = false;
        document.documentElement.classList.remove("covered");
        activity();
        settings();
      } catch {
        f.querySelector("[role=status]").textContent = "口令错误，请重试。";
      }
    };
  });
}
function activity() {
  clearTimeout(lockTimer);
  if (session && !locked) lockTimer = setTimeout(lock, 300000);
}
for (const event of ["pointerdown", "keydown", "wheel", "input"])
  window.addEventListener(event, activity);
function startSpace(
  value = nativeJournal
    ? "mine"
    : localStorage.mgMode || (localStorage.mgDemo ? "demo" : "series"),
) {
  if (locked) return;
  if (temporary && value === "temporary") {
    dlg.close();
    return;
  }
  if (writeFailed) {
    toast("存在未保存的修改，请先导出备份并刷新");
    return;
  }
  if (writing) {
    toast("正在加密，请稍后重试");
    return;
  }
  if (
    temporary &&
    value !== "temporary" &&
    !confirm("离开会丢弃临时空间的全部内容。继续？")
  )
    return;
  abortChat();
  comparison = null;
  stop();
  const target =
    value === "mine"
      ? "mgMine"
      : value === "demo"
        ? "mgDemo"
        : value === "temporary"
          ? null
          : "mgSeries";
  const raw = target && getSpace(target);
  const finish = (incoming, key = null) => {
    const next = Engine.migrate(
      incoming || {
        rows:
          value === "demo"
            ? structuredClone(samples)
            : value === "series"
              ? Timeline.series()
              : [],
        edits: {},
      },
    );
    session = key;
    activity();
    temporary = !target;
    demo = value === "demo" || value === "series";
    storageKey = target;
    saved = raw;
    data = next;
    ai = false;
    useVectors = false;
    provider = "ollama";
    inspectModel();
    if (!temporary && !nativeJournal) localStorage.mgMode = value;
    $("#map").innerHTML = "";
    sel = "";
    points = [];
    springs = [];
    initPeriod();
    reset();
    build();
    dlg.close();
    $("#body").replaceChildren();
    document.documentElement.classList.remove("covered");
  };
  try {
    const incoming = raw ? JSON.parse(raw) : null;
    if (incoming?.encrypted) {
      modal(
        "解锁个人空间",
        '<form><input type="password" autocomplete="current-password" placeholder="本地口令" required><button class="primary">解锁</button></form><p role="status"></p><button onclick="startSpace(\'series\')">返回示例</button> <button id="sealed">下载密文</button>',
      );
      $("#sealed").onclick = () => jsonFile(incoming, "mindgraph-locked");
      const f = $("form");
      f.onsubmit = async (e) => {
        e.preventDefault();
        try {
          const key = await Vault.derive(f.elements[0].value, incoming.salt);
          const plain = await Vault.open(incoming, key);
          if (dlg.open && f.isConnected) finish(JSON.parse(plain), key);
        } catch {
          if (f.isConnected)
            $("#body p").textContent = "口令错误或文件损坏。未修改数据。";
        }
      };
      return;
    }
    finish(incoming);
  } catch {
    modal(
      "无法读取",
      '已保留原数据。请先下载备份。<button id="rawCopy">下载原始文件</button> <button onclick="startSpace(\'demo\')">经典示例</button>',
    );
    $("#rawCopy").onclick = () => download(new Blob([raw]), "original.json");
  }
}
function settings() {
  modal(
    "空间与隐私",
    `<p>当前 · ${temporary ? "临时空间，不保存，关闭或刷新即丢弃" : demo ? "虚构示例" : "我的日记"}${session ? " · 已加密，闲置 5 分钟自动锁定" : " · " + (temporary ? "仅在内存" : nativeJournal ? "本机 SQLite 明文存储" : "浏览器明文存储")}</p>
 <div class="row">${["series", "demo", "mine", "temporary"].map((s, i) => `<button onclick="startSpace('${s}')">${["90 天示例", "经典示例", "我的空间", "无痕空间"][i]}</button>`).join("")}</div>
 <h3>模型权限 · 仅本次会话</h3>
 <p class="muted">默认离线。开启后可发送新日记、问题、节点名、命中摘录及统计。关闭记忆会停用日记检索。无痕模式也可手动调用模型。</p>
 <label><input id="aiSwitch" type="checkbox" ${ai ? "checked" : ""}> 允许模型分析</label>
 <select id="endpoint"><option value="ollama">本机 Ollama</option><option value="compatible" disabled>自配 OpenAI 兼容服务</option></select><p id="modelInfo" role="status" class="muted">正在检查本机配置…</p>
 <label><input type="checkbox" id="vector" ${useVectors ? "checked" : ""}> 允许本机嵌入模型读取可检索原文（每次最多 60 篇）</label>
 <label><input type="checkbox" ${data.noMemory ? "checked" : ""} onchange="data.noMemory=this.checked;save()"> 关闭长期记忆与统计摘要调用</label>
 <label><input type="checkbox" ${document.body.classList.contains("mask") ? "checked" : ""} onchange="document.body.classList.toggle('mask',this.checked)"> 遮罩图谱和正文（仅视觉）</label>
 <h3>备份与恢复</h3>
 ${nativeJournal ? '<p class="muted">桌面版与浏览器分开存储。迁移旧日记，请在原浏览器导出，再在这里导入。恢复会替换当前空间。</p><button onclick="nativeJournal.ShowBackups()">打开自动备份文件夹</button><p class="muted">我的空间保留最新副本和最多 7 个日期的旧版本。启用加密或清空时会移除旧副本。</p>' : ""}
 <button onclick="exportSpace()">导出 JSON</button> <button onclick="passwordPanel('export')">加密备份</button> <button onclick="restorePanel()">导入并预览</button>
 ${storageKey === "mgMine" ? (session ? '<button onclick="lock()">立即锁定</button>' : "<button onclick=\"passwordPanel('store')\">启用加密和应用锁</button>") : ""}
 <p class="muted">备份包含日记、草稿、记忆与已保存的对话。请在私人设备妥善保管。</p>
 <button onclick="Object.values(data.edits).forEach(v=>v.hidden=false);save();dlg.close()">恢复隐藏关联</button> <button onclick="eraseSpace()">清空当前空间</button>`,
  );
  $("#vector").parentElement.insertAdjacentHTML(
    "afterend",
    '<select id="embedding" aria-label="本机向量模型"><option value="nomic-embed-text">Nomic Embed Text</option><option value="bge-m3">BGE-M3 · 本机 Qwen 额外复核一段原文（最多 480 字）</option></select>',
  );
  $("#embedding").value = embedding;
  const endpointSelect = $("#endpoint"),
    info = $("#modelInfo");
  endpointSelect.value = provider;
  let destination = null;
  const availability = async () => {
    try {
      const res = await fetch("/providers", { cache: "no-store" });
      destination = (await res.json()).compatible || null;
      endpointSelect.options[1].disabled = !destination;
      info.textContent = destination
        ? "兼容服务目的地 · " + destination
        : "未配置兼容服务";
    } catch {
      info.textContent = "无法读取本机配置";
    }
    if (ai && info.isConnected && (provider === "ollama" || useVectors)) {
      try {
        const state = await (await fetch("/status")).json();
        if (ai)
          info.textContent +=
            " · Qwen " +
            (state.ready ? "可用" : "未安装") +
            " · 本地向量 " +
            ((embedding === "bge-m3" ? state.bge : state.vectors)
              ? "可用"
              : "未安装");
      } catch {
        if (ai) info.textContent += " · 无法连接本机 Ollama";
      }
    }
  };
  availability();
  const consent = () => {
    abortChat();
    provider = $("#endpoint").value;
    ai = $("#aiSwitch").checked;
    if (
      ai &&
      provider === "compatible" &&
      (!destination ||
        !confirm(
          "允许将请求内容发送至 " + destination + " 吗？此服务可能位于云端。",
        ))
    )
      ai = $("#aiSwitch").checked = false;
    embedding = $("#embedding").value;
    useVectors = $("#vector").checked = ai && $("#vector").checked;
    availability();
    inspectModel();
  };
  for (const id of ["#endpoint", "#aiSwitch", "#vector", "#embedding"])
    $(id).onchange = consent;
}
function exportSpace() {
  if (confirm("此文件为明文，确认下载到本机？"))
    jsonFile(data, "mindgraph-private");
}
function passwordPanel(action) {
  modal(
    "设置口令",
    '<p>请使用至少 10 个字符的独立长口令，遗忘后无法恢复。启用加密会将本空间当前数据改写为密文，请先留存备份。</p><form><input type="password" required minlength="10" autocomplete="new-password" placeholder="新口令"><input type="password" required minlength="10" autocomplete="new-password" placeholder="重复口令"><button class="primary">确认</button><p role="status"></p></form>',
  );
  const f = $("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const [a, b, btn, status] = f.elements;
    const hint = f.querySelector("p");
    if (a.value !== b.value) {
      hint.textContent = "两次输入不一致";
      return;
    }
    btn.disabled = true;
    try {
      const key = await Vault.derive(a.value),
        text = JSON.stringify(data),
        blob = await Vault.seal(text, key);
      if ((await Vault.open(blob, key)) !== text || !f.isConnected || !dlg.open)
        throw Error();
      if (action === "export") jsonFile(blob, "mindgraph-encrypted");
      else {
        if (storageKey !== "mgMine" || saved !== getSpace(storageKey))
          throw Error();
        const out = JSON.stringify(blob);
        putSpace(storageKey, out);
        saved = out;
        session = key;
        writeFailed = false;
        activity();
      }
      dlg.close();
      $("#body").replaceChildren();
      toast(action === "export" ? "已导出密文" : "应用锁已启用");
    } catch {
      hint.textContent = "加密失败或空间已变化，未替换原数据";
    } finally {
      btn.disabled = false;
    }
  };
}
function restorePanel() {
  modal(
    "恢复备份",
    '<form><input type="file" accept=".json" required><input type="password" autocomplete="off" placeholder="密文口令（明文留空）"><button>检查文件</button></form><div id="preview"></div>',
  );
  const f = $("form"),
    box = $("#preview");
  let version = 0;
  const invalidate = () => {
    version++;
    box.replaceChildren();
  };
  f.oninput = f.onchange = invalidate;
  f.onsubmit = async (e) => {
    e.preventDefault();
    invalidate();
    const ticket = version;
    const active = () =>
      ticket === version && box.isConnected && dlg.open && !locked;
    try {
      const file = f.elements[0].files[0];
      if (file.size > (nativeJournal ? 128000000 : 16000000)) throw Error();
      let obj = JSON.parse(await file.text());
      const wasEncrypted = !!obj.encrypted;
      let targetKey = session;
      if (obj.encrypted) {
        const inputKey = await Vault.derive(f.elements[1].value, obj.salt);
        obj = JSON.parse(await Vault.open(obj, inputKey));
        if (nativeJournal && storageKey === "mgMine" && !session)
          targetKey = inputKey;
      }
      if (!active()) return;
      const next = Engine.migrate(obj);
      box.innerHTML = `<p>${next.rows.length} 篇日记 · ${next.drafts.length} 份草稿 · ${next.chats.length} 个对话 · ${next.memories.length} 条记忆</p><p>替换${temporary ? "临时空间" : demo ? "示例空间" : "我的空间"}。${targetKey ? (session ? "保持加密。" : "将使用备份口令启用加密，清理旧自动备份。") : temporary ? "刷新后丢弃。" : "恢复后为明文。"}将先下载当前空间的回滚文件。</p><button>备份并替换</button>`;
      box.querySelector("button").onclick = async () => {
        if (!active()) return;
        if (writeFailed || writing) {
          box.textContent = "存在未保存的修改，请先导出备份。";
          return;
        }
        if (
          !confirm(
            wasEncrypted && !targetKey && !temporary
              ? "恢复后将以明文存储，确认继续？"
              : "确认只替换当前空间？",
          )
        )
          return;
        box.querySelector("button").disabled = true;
        await pending;
        if (!active()) return;
        try {
          const before = JSON.stringify(data);
          const backup = session ? await Vault.seal(before, session) : data;
          const replacement = targetKey
            ? JSON.stringify(await Vault.seal(JSON.stringify(next), targetKey))
            : JSON.stringify(next);
          if (!active()) return;
          if (!temporary && saved !== getSpace(storageKey)) throw Error();
          jsonFile(backup, "mindgraph-rollback");
          if (!temporary) {
            putSpace(storageKey, replacement);
            saved = replacement;
            session = targetKey;
            activity();
          }
          data = next;
          points = [];
          springs = [];
          sel = "";
          comparison = null;
          initPeriod();
          reset();
          build();
          dlg.close();
          toast("恢复完成");
        } catch {
          if (active()) box.textContent = "恢复失败，请检查容量和文件。";
        }
      };
    } catch {
      if (active())
        box.textContent = "文件格式、版本或口令不正确，未修改日记。";
    }
  };
}
function eraseSpace() {
  if (
    prompt(
      "清空当前空间的日记、记忆和已保存对话。" +
        (nativeJournal && storageKey === "mgMine" ? "同时删除自动备份。" : "") +
        "请输入「清空」确认",
    ) !== "清空"
  )
    return;
  data = Engine.migrate({ rows: [], edits: {} });
  initPeriod();
  comparison = null;
  if (save(true)) {
    dlg.close();
    $("#body").replaceChildren();
  }
}
if (nativeJournal)
  window.finishJournal = async () => {
    let ok = false;
    try {
      document.body.inert = true;
      $("#editor")?.flushDraft?.();
      await pending;
      ok = !writeFailed && !writing;
    } finally {
      window.chrome.webview.postMessage(ok ? "saved" : "failed");
    }
  };
