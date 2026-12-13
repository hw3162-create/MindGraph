// Pure retrieval functions. No browser storage or model requests here.
const Memory = (() => {
  const synonyms = [
    ["焦虑", "不安", "心慌", "忐忑", "紧张", "担忧"],
    ["平静", "放松", "平和", "松弛", "安心"],
    ["散步", "走走", "漫步", "遛弯"],
    ["疲惫", "疲倦", "很累", "疲劳"],
    ["被认可", "得到肯定", "获得认可"],
    ["开会", "会议", "例会"],
    ["失眠", "睡不着", "难以入睡"],
  ];
  function scope(eligible, visible, range) {
    const rows = eligible.filter((r) => !r.excluded);
    if (range === "all") return rows;
    if (range === "pinned") return rows.filter((r) => r.pinned);
    if (range === "7" || range === "30") {
      const last = rows.reduce(
        (end, r) => Math.max(end, Date.parse(r.date)),
        -Infinity,
      );
      return rows.filter(
        (r) => last - Date.parse(r.date) < Number(range) * 86400000,
      );
    }
    const ids = new Set(visible.map((r) => r.id));
    return rows.filter((r) => ids.has(r.id));
  }
  function bigrams(question) {
    return [
      ...new Set(
        [...question.matchAll(/(?=([\p{L}\p{N}]{2}))/gu)].map((m) => m[1]),
      ),
    ];
  }
  // Balance topical hits, pinned memories and recency within the local vector budget.
  function vectorPool(question, rows, suggestions = []) {
    const eligible = rows.filter((r) => !r.excluded);
    if (eligible.length <= 60) return eligible;
    const tokens = new Set(bigrams(question));
    const related = new Set(suggestions);
    for (const group of synonyms)
      if (group.some((t) => question.includes(t)))
        group.forEach((t) => related.add(t));
    const recent = eligible.sort((a, b) => b.date.localeCompare(a.date));
    const scored = recent
      .map((row) => {
        const match = row.tags.some(
          ([label]) => question.includes(label) || related.has(label),
        );
        const overlap = bigrams(row.text.slice(0, 480)).filter((t) =>
          tokens.has(t),
        ).length;
        return { row, score: (match ? 5 : 0) + Math.min(4, overlap) };
      })
      .filter((x) => x.score)
      .sort((a, b) => b.score - a.score);
    const pool = new Set(scored.slice(0, 36).map((x) => x.row));
    for (const row of recent.filter((r) => r.pinned).slice(0, 12))
      pool.add(row);
    for (const row of recent) {
      if (pool.size === 60) break;
      pool.add(row);
    }
    return [...pool];
  }
  function retrieve(
    question,
    rows,
    edges,
    suggestions = [],
    weights = new Map(),
    priority = 1.32,
  ) {
    const denied = new Set(
      rows.filter((r) => r.excluded).flatMap((r) => r.tags.map((t) => t[0])),
    );
    if (denied.size)
      edges = edges.filter((e) => !e.pair.some((l) => denied.has(l)));
    rows = rows.filter((r) => !r.excluded);
    const labels = new Set(rows.flatMap((r) => r.tags.map(([l]) => l)));
    const paths = new Map();
    const add = (label, score, path, links = []) => {
      if (!labels.has(label) || score <= (paths.get(label)?.score || 0)) return;
      paths.set(label, { score, path, links });
    };
    for (const label of labels)
      if (question.includes(label)) add(label, 10, [label]);
    for (const group of synonyms) {
      if (group.some((term) => question.includes(term)))
        for (const term of group) add(term, 8, [term]);
    }
    for (const label of suggestions.slice(0, 4)) add(label, 7, [label]);
    // Traverse visible links only. A manual confirmation carries more weight.
    for (let depth = 0; depth < 2; depth++) {
      const front = new Map(paths);
      for (const edge of edges) {
        if (edge.hidden) continue;
        for (const l of edge.pair) {
          const p = front.get(l),
            next = edge.pair.find((x) => x !== l);
          if (!p || p.path.includes(next)) continue;
          const weight = edge.ok
            ? 0.8
            : Math.min(0.62, 0.4 + 0.07 * edge.count);
          add(
            next,
            p.score * weight,
            [...p.path, next],
            [
              ...p.links,
              {
                pair: edge.pair,
                confirmed: !!edge.ok,
                note: edge.ok ? edge.note || "" : "",
              },
            ],
          );
        }
      }
    }
    const tokens = bigrams(question);
    const ranked = rows
      .map((row, id) => {
        const hits = row.tags
          .map(([l]) => paths.get(l))
          .filter(Boolean)
          .sort((a, b) => b.score - a.score);
        const literal = tokens.filter((t) => row.text.includes(t)).length;
        const p = hits[0];
        // Vectors may reorder grounded matches but cannot add unrelated sources.
        const vector =
          p || literal ? Math.max(0, Math.min(1, weights.get(row.id) || 0)) : 0;
        const score =
          vector +
          (p?.score || 0) +
          Math.min(3, literal) +
          hits.slice(1).reduce((n, x) => n + x.score * 0.08, 0);
        return {
          row,
          id,
          vector,
          score: score * (row.pinned ? priority : 1),
          path: p?.path || [],
          links: p?.links || [],
        };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
    // Reserve a slot for a related entry outside the direct matches.
    if (/上一次|最近一次/.test(question)) {
      const direct = ranked.filter(
        (h) => h.path.length === 1 && question.includes(h.path[0]),
      );
      if (direct.length)
        return direct
          .sort((a, b) => b.row.date.localeCompare(a.row.date))
          .slice(0, 1);
    }
    const result = ranked.slice(0, 4);
    const bridge = ranked.find((x) => x.path.length > 1);
    if (bridge && !result.includes(bridge)) result[3] = bridge;
    return result;
  }
  async function corroborate(question, rows, hits, weights, review) {
    if (!weights.size || /上一次|最近一次/.test(question)) return hits;
    const [id, score] = [...weights].sort((a, b) => b[1] - a[1])[0];
    const index = rows.findIndex((r) => r.id === id && !r.excluded);
    if (index < 0 || hits[0]?.row.id === id || score < 0.4) return hits;
    const row = rows[index],
      excerpt = row.text.slice(0, 480);
    if (hits[0]?.row.text.includes(question)) return hits;
    const { quote } = await review({ verify: true, question, excerpt });
    if (
      typeof quote !== "string" ||
      quote.trim().length < 2 ||
      !excerpt.includes(quote)
    )
      return hits;
    const previous = hits.find((h) => h.row.id === id);
    return [
      {
        row,
        id: index,
        path: [],
        links: [],
        ...previous,
        vector: score,
        quote,
      },
      ...hits.filter((h) => h.row.id !== id),
    ].slice(0, 4);
  }
  return { retrieve, corroborate, scope, vectorPool };
})();
if (typeof module !== "undefined") module.exports = Memory;
