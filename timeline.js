const Timeline = (() => {
  const day = (s) => Date.parse(s + "T00:00:00Z") / 86400000,
    iso = (d) => new Date(d * 86400000).toISOString().slice(0, 10);
  function series() {
    const stories = [
      [
        "考试前的晚上，我有些焦虑，又反复检查了一遍笔记。",
        "考试",
        "焦虑",
        "反复检查",
      ],
      [
        "准备项目汇报时我陷入了完美主义，改了好多遍，还是感到焦虑。",
        "项目汇报",
        "完美主义",
        "焦虑",
      ],
      [
        "和朋友散步聊到考试，有人陪伴让我很安心。",
        "散步",
        "考试",
        "陪伴",
        "安心",
      ],
      [
        "开会时说出了还没想好的部分，虽然紧张，也觉得自己被认可了。",
        "开会",
        "紧张",
        "被认可",
      ],
      [
        "项目汇报前越是焦虑，越容易拖延，最后又熬夜了。",
        "项目汇报",
        "焦虑",
        "拖延",
        "熬夜",
      ],
      [
        "加班之后很疲惫。我决定把剩下的事留给明天，好好休息。",
        "加班",
        "疲惫",
        "休息",
      ],
      [
        "开会之前我又开始自我怀疑。我在意能否被认可，也因此感到焦虑。",
        "开会",
        "自我怀疑",
        "被认可",
        "焦虑",
      ],
      [
        "下午准备项目汇报，反复检查邮件，心里一直很焦虑。",
        "项目汇报",
        "反复检查",
        "焦虑",
      ],
      [
        "跟朋友在河边散步。有人陪伴，心里多了一点平静。",
        "散步",
        "陪伴",
        "平静",
      ],
      ["傍晚去跑步，回家读书时感到平静。", "跑步", "读书", "平静"],
      [
        "项目汇报结束，出门散步，焦虑和片刻的平静都是真实的。",
        "项目汇报",
        "散步",
        "焦虑",
        "平静",
      ],
      ["留出一段休息时间，读书时感到安心。", "休息", "读书", "安心"],
    ];
    const groups = [
      "焦虑 平静 紧张 安心 疲惫",
      "考试 项目汇报 开会 加班",
      "自我怀疑 完美主义",
      "陪伴 休息 被认可",
      "反复检查 散步 拖延 熬夜 跑步 读书",
    ].map((s) => s.split(" "));
    return Array.from({ length: 90 }, (_, i) => {
      const choices =
        i < 30
          ? [0, 1, 2, 3, 4, 0, 1, 6]
          : i < 60
            ? [1, 4, 5, 6, 7, 8, 3, 7, 5]
            : [8, 9, 10, 11, 7, 8, 10, 5, 6, 1, 9];
      const [text, ...labels] =
        stories[choices[(i * 7 + Math.floor(i / 9)) % choices.length]];
      return {
        date: iso(day("2026-09-14") + i),
        text,
        tags: labels.map((l) => [l, groups.findIndex((g) => g.includes(l))]),
      };
    });
  }
  function graph(rows, edits = {}) {
    const ns = new Map(),
      es = new Map();
    for (const row of rows) {
      for (const [label, type] of row.tags) {
        if (!ns.has(label)) ns.set(label, { label, type, refs: [] });
        ns.get(label).refs.push(row);
      }
      for (let i = 0; i < row.tags.length; i++)
        for (let j = i + 1; j < row.tags.length; j++) {
          const pair = [row.tags[i][0], row.tags[j][0]].sort(),
            key = JSON.stringify(pair),
            edit = edits[key];
          if (edit?.hidden) continue;
          if (!es.has(key))
            es.set(key, { pair, key, ...edit, count: 0, refs: [] });
          const e = es.get(key);
          e.count++;
          e.refs.push(row);
          for (const rel of row.relations || []) {
            if (!rel.confirmed) continue;
            const labels = [rel.from, rel.to].map(
              (id) => row.entities.find((x) => x.id === id)?.label,
            );
            if (labels.every((l) => pair.includes(l)) && !edit) {
              e.ok = true;
              e.kind = rel.kind;
              e.direction = labels;
              e.note = rel.quote;
            }
          }
        }
    }
    return {
      nodes: [...ns.values()].sort((a, b) => b.refs.length - a.refs.length),
      edges: [...es.values()].sort((a, b) => b.count - a.count),
    };
  }
  function range(rows, start, end) {
    return rows.filter((r) => r.date >= start && r.date <= end);
  }
  function compare(a, b, edits) {
    const first = graph(a, edits),
      second = graph(b, edits);
    return ["nodes", "edges"].map((k) => {
      const index = (arr) => new Map(arr.map((n) => [n.key || n.label, n]));
      const A = index(first[k]),
        B = index(second[k]);
      return [...new Set([...A.keys(), ...B.keys()])]
        .map((key) => {
          const n = A.get(key) || B.get(key),
            left = A.get(key)?.refs || [],
            right = B.get(key)?.refs || [];
          return {
            label: n.label || n.pair.join(" × "),
            left,
            right,
            log: n.log || [],
            change: !left.length
              ? "新增"
              : !right.length
                ? "未再出现"
                : right.length - left.length,
          };
        })
        .sort(
          (x, y) =>
            Math.abs(y.right.length - y.left.length) -
            Math.abs(x.right.length - x.left.length),
        );
    });
  }
  function neighborhood(label, edges, hops) {
    const set = new Set([label]);
    for (let i = 0; i < hops; i++) {
      const before = new Set(set);
      for (const { pair } of edges)
        if (pair.some((x) => before.has(x))) pair.forEach((x) => set.add(x));
    }
    return set;
  }
  function calendar(rows, a, b) {
    const start = day(a),
      length = day(b) - start + 1;
    if (!Number.isInteger(length) || length < 1) return [];
    const width = length <= 91 ? 1 : length <= 637 ? 7 : Math.ceil(length / 91);
    const groups = Array.from(
      { length: Math.ceil(length / width) },
      (_, i) => ({
        from: iso(start + i * width),
        to: iso(Math.min(day(b), start + (i + 1) * width - 1)),
        width,
        entries: [],
        total: 0,
      }),
    );
    for (const r of rows) {
      if (r.date < a || r.date > b) continue;
      const bin = groups[Math.floor((day(r.date) - start) / width)];
      bin.total++;
      if (r.tags.some((t) => t[1] === 0)) bin.entries.push(r);
    }
    return groups;
  }
  return { day, iso, series, graph, range, compare, neighborhood, calendar };
})();
if (typeof module !== "undefined") module.exports = Timeline;
