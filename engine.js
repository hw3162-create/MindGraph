// Pure data and evidence operations. No DOM, filesystem or provider calls.
const Engine = (() => {
  const kinds = [
    "情绪",
    "事件",
    "想法",
    "需求",
    "行为",
    "人物",
    "地点",
    "目标",
  ];
  const relations = [
    "CO_OCCURS_WITH",
    "PRECEDES",
    "FOLLOWS",
    "USER_REPORTED_TRIGGER",
    "USER_REPORTED_RELIEF",
    "ASSOCIATED_WITH",
    "CONFLICTS_WITH",
    "SUPPORTS",
  ];
  const dict = [
    "焦虑 紧张 快乐 开心 平静 放松 难过 愤怒 失落 疲惫 孤独 害怕 压力 委屈 担心 烦躁 安心 不安 心慌",
    "项目汇报 工作汇报 项目展示 开会 加班 争吵 面试 考试 工作 分手 旅行 上课 截止日期",
    "自我怀疑 完美主义 不够好 怕出错 害怕失败",
    "被认可 安全感 陪伴 休息 理解 支持 自由",
    "拖延 熬夜 散步 冥想 跑步 回避 失眠 反复检查 读书 运动",
    "朋友 同事 妈妈 爸爸 老师 伴侣 同学",
    "学校 公园 办公室 河边 家里 图书馆",
    "早睡 坚持运动 完成论文 学会游泳",
  ].map((s) => s.split(" "));
  const uid = () => crypto.randomUUID();
  function ensure(ok) {
    if (!ok) throw Error("格式或证据不符合要求");
  }
  function dateOK(s) {
    return (
      typeof s === "string" &&
      /^\d{4}-\d\d-\d\d$/.test(s) &&
      Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString().slice(0, 10) === s
    );
  }
  function validateTags(tags, text, strict = true) {
    ensure(Array.isArray(tags) && tags.length <= 12);
    const seen = new Set();
    for (const t of tags) {
      ensure(
        Array.isArray(t) &&
          t.length === 2 &&
          typeof t[0] === "string" &&
          t[0].length > 0 &&
          t[0].length <= 12 &&
          !/\s/.test(t[0]) &&
          Number.isInteger(t[1]) &&
          !!kinds[t[1]] &&
          !seen.has(t[0]) &&
          (!strict || text.includes(t[0])),
      );
      seen.add(t[0]);
    }
    return tags;
  }
  function attributable(text, word) {
    return text
      .split(word)
      .slice(0, -1)
      .some((_, i, parts) => {
        const at = parts.slice(0, i + 1).join(word).length;
        const prefix = text
          .slice(0, at)
          .split(/[，。！？；\n]/)
          .at(-1);
        const tail = text.slice(at + word.length, at + word.length + 16);
        return (
          !/(没(有)?|不再|并非|并不|不太|未曾|没觉得|不感到|不觉得|不确定|是否|是不是|也许|可能|难道|好像|毫不|没有感到|别人说|说自己|他说|她说|说：|[“「『"])[^，。！？]{0,8}$/.test(
            prefix,
          ) && !/(反话|讽刺)/.test(tail)
        );
      });
  }
  function resolve(text, tags) {
    validateTags(tags, text);
    const seen = new Set(),
      out = [];
    for (const [name, suggested] of [...tags, ...infer(text)]) {
      const known = dict.findIndex((group) => group.includes(name));
      const type = known < 0 ? suggested : known;
      const key =
        type === 0 ? dict[0].find((x) => name.includes(x)) || name : name;
      if (seen.has(key) || (type === 0 && !attributable(text, key))) continue;
      seen.add(key);
      out.push([key, type]);
    }
    return out.slice(0, 12);
  }
  function infer(text) {
    const list = [];
    dict.forEach((group, type) =>
      group.forEach((label) => {
        const at = text.indexOf(label);
        if (at < 0 || list.some(([other]) => other.includes(label))) return;
        const prefix = text.slice(Math.max(0, at - 7), at);
        if (
          /(?:没有|并不|不再|没觉得|未曾|不感到|不觉得|一点也不|不太|并非|毫不|没那么|不)$/.test(
            prefix,
          )
        )
          return;
        if (type !== 0 || attributable(text, label)) list.push([label, type]);
      }),
    );
    return list.slice(0, 12);
  }
  function suggest(label, labels) {
    const groups = [
      ["项目展示", "项目汇报", "工作汇报", "向领导汇报"],
      ["心慌", "焦虑", "不安", "紧张"],
      ["走走", "散步", "漫步"],
      ["失眠", "睡不着"],
    ];
    return labels
      .filter(
        (x) =>
          x !== label &&
          (groups.some((g) => g.includes(label) && g.includes(x)) ||
            Array.from(label).filter((c) => x.includes(c)).length >= 2),
      )
      .slice(0, 4);
  }
  function entities(r, source = "legacy", confirmed = false) {
    const previous = r.entities || [];
    return (r.original || r.tags).map(([label, type]) => {
      const start = r.text.indexOf(label),
        end = start < 0 ? -1 : start + label.length;
      const old = previous.find((x) => x.label === label && x.type === type);
      return {
        id: old?.id || uid(),
        row: r.id,
        label,
        type,
        start,
        end,
        quote: start < 0 ? "" : r.text.slice(start, end),
        date: r.date,
        time: r.time || "",
        source: old?.source || source,
        confirmed: old?.confirmed ?? confirmed,
      };
    });
  }
  function checkRelation(rel, r) {
    const a = r.entities.find((x) => x.id === rel.from),
      b = r.entities.find((x) => x.id === rel.to);
    ensure(
      a &&
        b &&
        a !== b &&
        relations.includes(rel.kind) &&
        Number.isInteger(rel.start) &&
        Number.isInteger(rel.end) &&
        rel.start >= 0 &&
        rel.end <= r.text.length &&
        rel.start < rel.end &&
        typeof rel.quote === "string" &&
        r.text.slice(rel.start, rel.end) === rel.quote &&
        rel.quote.includes(a.label) &&
        rel.quote.includes(b.label),
    );
    return true;
  }
  function proposals(r) {
    const out = [];
    for (const a of r.entities)
      for (const b of r.entities) {
        if (a.start < 0 || a.end > b.start) continue;
        const mid = r.text.slice(a.end, b.start);
        if (mid.length > 16 || /[。！？\n]/.test(mid)) continue;
        const kind = /缓解|减轻/.test(mid)
          ? relations[4]
          : /引发|导致/.test(mid)
            ? relations[3]
            : /之后|然后|随后/.test(mid)
              ? relations[1]
              : null;
        if (kind)
          out.push({
            kind,
            from: a.id,
            to: b.id,
            start: a.start,
            end: b.end,
            quote: r.text.slice(a.start, b.end),
            source: "rule",
          });
      }
    return out;
  }
  function applyAliases(d) {
    const alias = new Map(d.aliases || []);
    for (const r of d.rows) {
      const tags = new Map();
      for (const [name, type] of r.original || r.tags)
        tags.set(alias.get(name) || name, type);
      r.tags = [...tags];
    }
  }
  function checkFields(r) {
    for (const field of ["labels", "check"])
      ensure(
        r[field] == null ||
          (Array.isArray(r[field]) &&
            r[field].every((x) => typeof x === "string")),
      );
    ensure(r.body == null || typeof r.body === "string");
    ensure(r.excluded == null || typeof r.excluded === "boolean");
  }
  function splitDraft(body, date) {
    return body
      .replace(/\r\n?/g, "\n")
      .split(/\n---\n/)
      .map((part) => {
        const prefix = part.match(/^@(\d{4}-\d\d-\d\d)\n/);
        return prefix && dateOK(prefix[1])
          ? { date: prefix[1], body: part.slice(prefix[0].length) }
          : { date, body: part };
      });
  }
  function planImport(chunks, d, date) {
    const seen = new Set();
    const key = (r) => r.date + "\n" + r.body.trim().replace(/\s+/g, " ");
    for (const r of d.rows)
      seen.add(key({ date: r.date, body: r.body || r.text }));
    for (const r of d.drafts)
      for (const part of splitDraft(r.body, r.date)) seen.add(key(part));
    return chunks
      .flatMap((chunk) => splitDraft(chunk, date))
      .map((part) => {
        const body = part.body.trim(),
          invalid = !body || body.length > 6000 || !dateOK(part.date);
        const id = key(part),
          duplicate = !invalid && seen.has(id);
        if (!invalid) seen.add(id);
        return {
          ...part,
          body,
          duplicate,
          invalid,
          selected: !invalid && !duplicate,
        };
      });
  }
  function putDraft(d, item) {
    d.drafts = [item, ...d.drafts.filter((x) => x.id !== item.id)];
  }
  function dropDraft(d, id) {
    d.drafts = d.drafts.filter((x) => x.id !== id);
  }
  function migrate(value) {
    const d = structuredClone(value);
    ensure(
      d &&
        [undefined, 1, 2].includes(d.version) &&
        Array.isArray(d.rows) &&
        d.edits &&
        typeof d.edits === "object" &&
        !Array.isArray(d.edits),
    );
    ensure(
      d.priority == null ||
        (Number.isFinite(d.priority) && d.priority >= 1 && d.priority <= 2),
    );
    ensure(d.noMemory == null || typeof d.noMemory === "boolean");
    const ids = new Set();
    for (const r of d.rows) {
      ensure(typeof r.text === "string" && dateOK(r.date));
      checkFields(r);
      validateTags(r.tags, r.text, false);
      r.id ??= uid();
      ensure(typeof r.id === "string" && !ids.has(r.id));
      ids.add(r.id);
      r.original ??= r.tags;
      validateTags(r.original, r.text, false);
      r.entities = entities(r);
      for (const rel of r.relations || []) checkRelation(rel, r);
      ensure(!r.time || /^\d\d:\d\d$/.test(r.time));
      ensure(
        !r.labels ||
          (Array.isArray(r.labels) &&
            r.labels.every((s) => typeof s === "string")),
      );
      ensure(!r.updated || typeof r.updated === "string");
    }
    d.drafts ??= [];
    ensure(Array.isArray(d.drafts));
    if (d.draft) {
      const { id, ...fields } = d.draft;
      d.drafts.unshift({
        ...fields,
        id: uid(),
        entryId: id === "new" ? null : id,
        name: "原有草稿",
      });
      delete d.draft;
    }
    const draftIds = new Set();
    for (const item of d.drafts) {
      ensure(
        typeof item.id === "string" &&
          item.id &&
          !draftIds.has(item.id) &&
          (item.entryId === null || ids.has(item.entryId)) &&
          typeof item.name === "string" &&
          item.name.length <= 60 &&
          typeof item.body === "string" &&
          (!item.date || dateOK(item.date)) &&
          (!item.time || /^\d\d:\d\d$/.test(item.time)),
      );
      checkFields(item);
      draftIds.add(item.id);
    }
    for (const [k, v] of Object.entries(d.edits)) {
      const pair = JSON.parse(k);
      ensure(
        Array.isArray(pair) &&
          pair.length === 2 &&
          v &&
          typeof v === "object" &&
          Object.keys(v).every((x) =>
            ["ok", "hidden", "note", "log", "kind", "direction"].includes(x),
          ),
      );
      ensure(
        !v.direction ||
          (Array.isArray(v.direction) &&
            v.direction.every((x) => typeof x === "string")),
      );
      ensure(
        !v.log || (Array.isArray(v.log) && v.log.every((t) => dateOK(t.date))),
      );
    }
    if (d.yearNotes !== undefined) {
      ensure(
        d.yearNotes &&
          typeof d.yearNotes === "object" &&
          !Array.isArray(d.yearNotes),
      );
      for (const [year, note] of Object.entries(d.yearNotes))
        ensure(
          /^\d{4}$/.test(year) &&
            typeof note === "string" &&
            note.length <= 3000,
        );
    }
    d.aliases ??= [];
    ensure(
      Array.isArray(d.aliases) &&
        d.aliases.every(
          (t) =>
            Array.isArray(t) &&
            t.length === 2 &&
            t.every((x) => typeof x === "string" && x.length <= 12 && x.length),
        ),
    );
    for (const p of Object.values(d.positions || {}))
      ensure(Number.isFinite(p.x) && Number.isFinite(p.y));
    d.memories ??= [];
    d.chats ??= [];
    ensure(Array.isArray(d.memories) && Array.isArray(d.chats));
    for (const m of d.memories)
      ensure(
        typeof m.text === "string" &&
          Array.isArray(m.sources) &&
          m.sources.every((id) => ids.has(id)) &&
          dateOK(m.date),
      );
    for (const chat of d.chats) {
      ensure(typeof chat.title === "string" && Array.isArray(chat.turns));
      for (const t of chat.turns)
        ensure(
          typeof t.q === "string" &&
            typeof t.a === "string" &&
            Array.isArray(t.sources) &&
            t.sources.every((id) => ids.has(id)),
        );
    }
    d.version = 2;
    applyAliases(d);
    return d;
  }
  function purge(d, id) {
    d.memories = d.memories.filter((m) => !m.sources.includes(id));
    d.chats = d.chats.filter(
      (c) => !c.turns.some((t) => t.sources.includes(id)),
    );
    const labels = new Set(d.rows.flatMap((r) => r.original.map((t) => t[0])));
    d.aliases = d.aliases.filter(([a, b]) => labels.has(a) && labels.has(b));
    applyAliases(d);
    const names = new Set(
      d.rows.flatMap((r) => r.tags.map((t) => JSON.stringify(t[0]))),
    );
    for (const k of Object.keys(d.positions || {}))
      if (!names.has(k)) delete d.positions[k];
    for (const k of Object.keys(d.edits))
      if (
        !d.rows.some((r) =>
          JSON.parse(k).every((l) => r.tags.some((t) => t[0] === l)),
        )
      )
        delete d.edits[k];
    d.drafts = d.drafts.filter((x) => x.entryId !== id);
    if (d.draft?.id === id) delete d.draft;
  }
  function cosine(a, b) {
    if (!a || !b || !a.length || a.length !== b.length) return 0;
    let x = 0,
      y = 0,
      z = 0;
    for (let i = 0; i < a.length; i++) {
      x += a[i] * b[i];
      y += a[i] ** 2;
      z += b[i] ** 2;
    }
    return x / Math.sqrt(y * z) || 0;
  }
  function allowed(d, rows) {
    return !d.noMemory ? rows.filter((r) => !r.excluded) : [];
  }
  function validCitations(answer, n) {
    const refs = [...answer.matchAll(/\[(\d+)\]/g)];
    return (
      (!n || refs.length > 0) && refs.every((m) => +m[1] >= 1 && +m[1] <= n)
    );
  }
  return {
    resolve,
    uid,
    kinds,
    relations,
    dateOK,
    validateTags,
    infer,
    suggest,
    entities,
    checkRelation,
    proposals,
    applyAliases,
    splitDraft,
    planImport,
    putDraft,
    dropDraft,
    migrate,
    purge,
    cosine,

    allowed,
    risk(q) {
      return /自杀|不想活|结束(?:自己的|我的)?生命|伤害自己|自残|轻生|马上跳楼|想死|活不下去|killmyself|hurtmyself|endmylife|suicid|selfharm|wanttodie/i.test(
        q.normalize("NFKC").replace(/[\s\p{P}\u200B-\u200D]/gu, ""),
      );
    },
    validCitations,
  };
})();
if (typeof module !== "undefined") module.exports = Engine;
