// Positions live in graph space. Zoom and pan only change the SVG transform.
let points = [],
  springs = [],
  frame,
  drag,
  steps = 0,
  factor = 1,
  origin = [0, 0],
  clustered = false;
const night = () => document.documentElement.dataset.theme === "dark";
function theme() {
  document.documentElement.dataset.theme = night() ? "light" : "dark";
  putSpace("mgTheme", document.documentElement.dataset.theme);
  paintTheme();
  if (points.length) position();
}
function paintTheme() {
  $("#theme").innerHTML = icon(night() ? "sun" : "moon");
  $("#theme").title = night() ? "切换浅色模式" : "切换深色模式";
  $("#theme").setAttribute("aria-label", $("#theme").title);
}
function layout() {
  $("#menu").hidden = true;
  drag = null;
  const past = points;
  const old = new Map(points.map((p) => [p.label, p]));
  points = nodes.map(({ label, refs, type }, i) => {
    const a = i * 2.4,
      r = 65 * Math.sqrt(i),
      prev = old.get(label) || data.positions?.[JSON.stringify(label)];
    return {
      label,
      type,
      fixed: !!data.positions?.[JSON.stringify(label)]?.fixed,
      count: refs.length,
      fresh: !prev,
      prevR: prev?.r,
      x: prev?.x ?? Math.cos(a) * r * 1.4,
      y: prev?.y ?? Math.sin(a) * r * 0.8,
      vx: 0,
      vy: 0,
      r: Math.min(54, 23 + Math.sqrt(refs.length) * 4.5),
    };
  });
  const lookup = new Map(points.map((p) => [p.label, p]));
  springs = edges.map((e) => ({
    ...e,
    a: lookup.get(e.pair[0]),
    b: lookup.get(e.pair[1]),
  }));
  draw();
  if (
    points.length <= 300 &&
    past.length <= 300 &&
    kind === "time" &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    const now = new Set(points.map((p) => p.label));
    for (const p of past)
      if (!now.has(p.label) && p.el) {
        const ghost = p.el.cloneNode(true);
        ghost.style.pointerEvents = "none";
        ghost.removeAttribute("data-index");
        ghost.removeAttribute("role");
        ghost.setAttribute("tabindex", "-1");
        svg.firstElementChild.append(ghost);
        ghost.animate([{ opacity: 0.6 }, { opacity: 0 }], {
          duration: 360,
          easing: "ease-out",
        }).onfinish = () => ghost.remove();
      }
    for (const p of points) {
      if (p.fresh || !p.prevR)
        p.el.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 450,
          easing: "ease-out",
        });
      else if (p.prevR !== p.r)
        p.el
          .querySelector(".orb,.chosen")
          .animate([{ r: p.prevR + "px" }, { r: p.r + "px" }], {
            duration: 450,
            easing: "ease-out",
          });
    }
    svg.querySelectorAll("path").forEach((path) =>
      path.animate([{ opacity: 0.25 }, { opacity: 0.85 }], {
        duration: 450,
        easing: "ease-out",
      }),
    );
  }
  settleGraph();
}
function bounds() {
  const w = svg.clientWidth,
    h = svg.clientHeight;
  const stretch = Math.max(1, Math.sqrt(points.length / 15));
  const ratio = Math.min(2.4, Math.max(0.78, w / Math.max(h, 1)));
  const height = Math.sqrt(465000 / ratio) * stretch,
    width = height * ratio;
  factor = Math.max(0.01, Math.min((w - 6) / width, (h - 6) / height) * zoom);
  origin = [w / 2 + dx, h / 2 + dy];
  return { width, height };
}
function tick() {
  const { width, height } = bounds();
  if (points.length > 75) {
    largeTick(width, height);
    return;
  }
  const anchors = [
    [0, 0],
    [-0.31, -0.23],
    [0.31, -0.23],
    [-0.31, 0.23],
    [0.31, 0.23],
    [0, -0.32],
    [0, 0.32],
    [0.38, 0],
  ];
  for (const p of points) {
    const [x, y] = clustered ? anchors[p.type] : [0, 0];
    p.vx += (x * width - p.x) * (clustered ? 0.065 : 0.009);
    p.vy += (y * height - p.y) * (clustered ? 0.065 : 0.019);
  }
  function force(a, b, f) {
    const x = b.x - a.x,
      y = b.y - a.y,
      d = Math.hypot(x, y) || 0.01;
    const m = f(d) / d;
    a.vx += x * m;
    a.vy += y * m;
    b.vx -= x * m;
    b.vy -= y * m;
  }
  for (const { a, b, count, ok } of springs)
    force(
      a,
      b,
      (d) =>
        (d - 165) *
        (clustered ? 0.001 : 0.012) *
        (ok ? 2 : 1) *
        Math.sqrt(Math.min(count, 4)),
    );
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    for (let j = i + 1; j < points.length; j++) {
      const b = points[j];
      force(
        a,
        b,
        (d) =>
          -Math.min(15, (clustered ? 6700 : 38000) / (d * d + 1)) -
          0.28 * Math.max(0, a.r + b.r + 22 - d),
      );
    }
  }
  for (const p of points) {
    if (p.fixed || p === drag?.p) continue;
    const limit = (n, max) => Math.max(-max, Math.min(max, n));
    p.x = limit(p.x + (p.vx *= 0.68), width / 2 - p.r - 12);
    p.y = limit(p.y + (p.vy *= 0.68), height / 2 - p.r - 12);
  }
  // Project overlapping discs apart after integration, including at the canvas edges.
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      for (let j = i + 1; j < points.length; j++) {
        const b = points[j],
          x = b.x - a.x || 0.01,
          y = b.y - a.y,
          d = Math.hypot(x, y);
        const overlap = a.r + b.r + 19 - d;
        if (overlap <= 0) continue;
        const delta = (overlap / d) * 0.5;
        if (!a.fixed && a !== drag?.p) {
          a.x -= x * delta;
          a.y -= y * delta;
        }
        if (!b.fixed && b !== drag?.p) {
          b.x += x * delta;
          b.y += y * delta;
        }
      }
    }
    for (const p of points) {
      if (p.fixed || p === drag?.p) continue;
      p.x = Math.sign(p.x) * Math.min(Math.abs(p.x), width / 2 - p.r - 10);
      p.y = Math.sign(p.y) * Math.min(Math.abs(p.y), height / 2 - p.r - 10);
    }
  }
}
function settleGraph() {
  cancelAnimationFrame(frame);
  if (!points.length) {
    draw();
    return;
  }
  steps = points.length > 75 ? 30 : 88;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function run() {
    for (let i = 0; i < (reduced ? steps : points.length > 75 ? 1 : 2); i++)
      tick();
    steps -= reduced ? steps : points.length > 75 ? 1 : 2;
    position();
    if (steps > 0) frame = requestAnimationFrame(run);
  }
  run();
}
function position(transformOnly = false) {
  bounds();
  const compact = points.length >= 300 && factor < 0.38;
  const fast = FastMap.draw(compact),
    overview = fast && compact;
  const changed =
    svg.classList.contains("overview") !== overview ||
    svg.classList.contains("accelerated") !== fast;
  svg.classList.toggle("accelerated", fast);
  svg.classList.toggle("overview", overview);
  svg.classList.toggle("compact", compact);
  if (!fast) svg.dataset.renderer = "svg";
  const scene = svg.firstElementChild;
  if (!scene) return;
  scene.setAttribute(
    "transform",
    `translate(${origin.join(" ")}) scale(${factor})`,
  );
  if (transformOnly && !changed) {
    $("#pct").textContent = Math.round(zoom * 100) + "%";
    return;
  }
  syncGeometry(overview, fast);
  $("#pct").textContent = Math.round(zoom * 100) + "%";
}
function syncGeometry(overview = false, fast = false) {
  for (const p of points)
    if (
      !overview ||
      p.label === sel ||
      p.el === document.activeElement ||
      marked.has(p.label)
    )
      p.el.setAttribute("transform", `translate(${p.x} ${p.y})`);
  if (!fast)
    springs.forEach(({ a, b, el }) =>
      el.setAttribute("d", `M${a.x} ${a.y} L${b.x} ${b.y}`),
    );
  $("#pct").textContent = Math.round(zoom * 100) + "%";
}
function draw() {
  if (!nodes) return;
  lastHover = undefined;
  FastMap.hover();
  const query = $("#search").value.trim();
  const scope =
    kind === "focus" ? Timeline.neighborhood(sel, edges, hops) : null;
  $("#tip").hidden = true;
  $("#hint").innerHTML = marked.size
    ? `已选 ${marked.size} 个 <button class="flat" onclick="pinMarked()">固定</button><button class="flat" onclick="marked.clear();draw()">取消</button>`
    : kind === "focus"
      ? `<button class="flat" onclick="hops=hops===1?2:1;draw();fit()">${hops} 跳 · 切换</button>`
      : "";
  const circles = points
    .map((p, i) => {
      const { r, label, type } = p,
        c = colors[type],
        on = sel === label;
      p.show = (!scope || scope.has(label)) && p.count >= minCount;
      p.visible =
        p.show && (filter < 0 || filter === type) && label.includes(query);
      const chunks =
        Array.from(label)
          .join("")
          .match(/.{1,6}/gu) || [];
      return `<g data-index="${i}" role="button" tabindex="-1" aria-pressed="${on}" aria-label="${esc(label)}，${types[type]}，${p.count} 篇" display="${p.show ? "inline" : "none"}" opacity="${p.visible ? 1 : 0.08}" style="--tone:${c}">
   ${on ? `<circle r="${r + 6}" fill="none" stroke="${c}" opacity=".76"/>` : ""}
   ${marked.has(label) ? `<circle r="${r + 7}" fill="none" stroke="var(--accent)" stroke-width="4"/>` : ""}
   <circle r="${r}" class="${on ? "chosen" : "orb"}" stroke="${c}" stroke-width="1.1"/>
   ${chunks.map((line, j) => `<text fill="${on ? "white" : "var(--ink)"}" text-anchor="middle" y="${6 + 17 * (j - (chunks.length - 1) / 2)}" font-size="${Math.min(on ? 22 : 17, (r * 1.78) / line.length)}" font-weight="600">${esc(line)}</text>`).join("")}${p.fixed ? `<circle cy="${-r}" r="6" fill="var(--accent)" stroke="white" stroke-width="2"/>` : ""}</g>`;
    })
    .join("");
  const lines = springs
    .map(
      ({ a, b, pair, count, ok }) =>
        `<path display="${a.show && b.show ? "inline" : "none"}" fill="none" stroke="${pair.includes(sel) ? "var(--focus)" : "var(--link)"}" opacity="${a.visible && b.visible ? 0.88 : 0.08}" stroke-width="${Math.min(1.9, 0.48 + Math.sqrt(count) * 0.24)}" stroke-dasharray="${ok ? "none" : "3 4"}"/>`,
    )
    .join("");
  const focused = svg.contains(document.activeElement);
  svg.innerHTML = "<g>" + lines + circles + "</g>";
  const children = svg.firstElementChild.children;
  springs.forEach((e, i) => (e.el = children[i]));
  points.forEach((p, i) => (p.el = children[springs.length + i]));
  const target =
    points.find((p) => p.visible && p.label === sel) ||
    points.find((p) => p.visible);
  if (target) {
    target.el.setAttribute("tabindex", "0");
    if (focused) target.el.focus({ preventScroll: true });
  }
  position();
  $("#legend").innerHTML = types
    .map(
      (t, i) =>
        `<button ${nodes.some((n) => n.type === i) ? "" : "hidden"} class="flat ${filter === i ? "active" : ""}" onclick="filter=filter===${i}?-1:${i};draw()"><i class="key" style="--c:${colors[i]}"></i>${t}</button>`,
    )
    .join("");
}
svg.addEventListener("keydown", (e) => {
  const node = e.target.closest("[data-index]");
  if (!node || e.ctrlKey || e.altKey || e.metaKey) return;
  const index = Number(node.dataset.index);
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    pick(index);
    return;
  }
  const visible = points.filter((p) => p.visible);
  if (!visible.length) return;
  const i = visible.indexOf(points[index]);
  const next = {
    Home: 0,
    End: visible.length - 1,
    ArrowRight: i + 1,
    ArrowDown: i + 1,
    ArrowLeft: i - 1,
    ArrowUp: i - 1,
  };
  if (!Object.hasOwn(next, e.key)) return;
  e.preventDefault();
  const p = visible[(next[e.key] + visible.length) % visible.length];
  svg.querySelector('[tabindex="0"]')?.setAttribute("tabindex", "-1");
  p.el.setAttribute("tabindex", "0");
  p.el.focus({ preventScroll: true });
  highlight(points.indexOf(p));
});
svg.addEventListener("focusout", () => {
  // Replacing a focused SVG subtree fires blur before new points have elements.
  if (points[0]?.el) highlight();
});
function reset() {
  marked.clear();
  minCount = 1;
  dx = dy = 0;
  zoom = 1;
  filter = -1;
  $("#search").value = "";
  draw();
}
function scale(v) {
  zoom = Math.max(0.25, Math.min(25, zoom * v));
  position(true);
}
svg.onpointerdown = (e) => {
  if (e.button !== 0) return;
  stop();
  $("#menu").hidden = true;
  const i = FastMap.hit(e);
  drag = {
    box: e.shiftKey,
    p: points[i],
    i,
    x: e.clientX,
    y: e.clientY,
    dx,
    dy,
  };
  svg.setPointerCapture(e.pointerId);
};
svg.onpointermove = (e) => {
  if (!drag) {
    if (svg.classList.contains("overview")) {
      const i = FastMap.hit(e);
      if (i !== lastHover) highlight(i);
    }
    return;
  }
  const x = e.clientX - drag.x,
    y = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(x, y) < 4) return;
  drag.moved = true;
  if (drag.box) {
    const rect = svg.getBoundingClientRect();
    marked = new Set(
      points
        .filter((p) => {
          const px = p.x * factor + origin[0] + rect.left,
            py = p.y * factor + origin[1] + rect.top;
          return (
            p.visible &&
            (px - e.clientX) * (px - drag.x) <= 0 &&
            (py - e.clientY) * (py - drag.y) <= 0
          );
        })
        .map((p) => p.label),
    );
    draw();
    svg.insertAdjacentHTML(
      "beforeend",
      `<rect x="${Math.min(e.clientX, drag.x) - rect.left}" y="${Math.min(e.clientY, drag.y) - rect.top}" width="${Math.abs(x)}" height="${Math.abs(y)}" stroke="var(--accent)" fill="#73857424"/>`,
    );
    return;
  }
  if (drag.p) {
    const box = svg.getBoundingClientRect();
    Object.assign(drag.p, {
      x: (e.clientX - box.left - origin[0]) / factor,
      y: (e.clientY - box.top - origin[1]) / factor,
      vx: 0,
      vy: 0,
    });
    settleGraph();
  } else {
    dx = drag.dx + x;
    dy = drag.dy + y;
    position(true);
  }
};
svg.onpointerup = () => {
  const d = drag;
  drag = null;
  if (d?.p && !d.moved) pick(+d.i);
  if (d?.box) {
    draw();
    return;
  }
  if (d?.p && d.moved) {
    d.p.fixed = true;
    remember();
    draw();
    settleGraph();
    toast("位置已固定 · 右键可解除");
  }
  if (d?.p && !d.moved) {
    if (performance.now() - lastClick < 380 && previous === sel) {
      view("focus");
      fit();
    }
    previous = sel;
    lastClick = performance.now();
  }
};
svg.onlostpointercapture = () => (drag = null);
svg.onwheel = (e) => {
  e.preventDefault();
  scale(e.deltaY > 0 ? 0.9 : 1.1);
};
new ResizeObserver(() => settleGraph()).observe(svg);

let lastClick = -1000,
  previous;
function remember() {
  data.positions = { ...data.positions };
  for (const p of points)
    data.positions[JSON.stringify(p.label)] = {
      x: p.x,
      y: p.y,
      fixed: p.fixed,
    };
  commitData();
}
function clearPins() {
  data.positions = {};
  points.forEach((p) => (p.fixed = false));
  remember();
  draw();
  settleGraph();
}
function pinMarked() {
  for (const p of points) if (marked.has(p.label)) p.fixed = true;
  remember();
  marked.clear();
  draw();
}
function fit() {
  const ps = points.filter((p) => p.visible);
  if (!ps.length) return;
  const loX = Math.min(...ps.map((p) => p.x - p.r)),
    hiX = Math.max(...ps.map((p) => p.x + p.r)),
    loY = Math.min(...ps.map((p) => p.y - p.r)),
    hiY = Math.max(...ps.map((p) => p.y + p.r));
  zoom = Math.min(
    25,
    (zoom / factor) *
      Math.min(
        svg.clientWidth / (hiX - loX + 60),
        svg.clientHeight / (hiY - loY + 60),
      ),
  );
  bounds();
  dx = (-(loX + hiX) * factor) / 2;
  dy = (-(loY + hiY) * factor) / 2;
  position();
}
function locate(force = false) {
  const query = $("#search").value.trim();
  if (!query) {
    reset();
    return;
  }
  const i = nodes.findIndex((n) =>
    force ? n.label.includes(query) : n.label === query,
  );
  if (i >= 0) {
    filter = -1;
    minCount = 1;
    pick(i);
    zoom = Math.max(1, (zoom / factor) * 1.1);
    bounds();
    dx = -points[i].x * factor;
    dy = -points[i].y * factor;
    position();
  } else {
    draw();
    if (force) toast("未找到匹配节点");
  }
}
function menuAt(i, x, y) {
  const menu = $("#menu");
  menu.hidden = false;
  menu.innerHTML = `<button onclick="points[${i}].fixed=!points[${i}].fixed;remember();draw();settleGraph()">${points[i].fixed ? "解除固定" : "固定位置"}</button><button onclick="pick(${i});view('focus');fit()">聚焦此处</button><button onclick="pick(${i});historyView(true)">相关日记</button>`;
  menu.style.left = Math.min(x, svg.clientWidth - menu.offsetWidth) + "px";
  menu.style.top = Math.min(y, svg.clientHeight - menu.offsetHeight) + "px";
}
svg.oncontextmenu = (e) => {
  e.preventDefault();
  const i = FastMap.hit(e);
  if (i !== undefined) {
    const box = svg.getBoundingClientRect();
    menuAt(+i, e.clientX - box.left, e.clientY - box.top);
  }
};
$("#menu").addEventListener("click", () => ($("#menu").hidden = true));
let lastHover;
function highlight(i) {
  lastHover = i;
  FastMap.hover(i);
  const p = points[i],
    near = p ? Timeline.neighborhood(p.label, edges, 1) : null;
  if (svg.classList.contains("accelerated")) position();
  else {
    for (const q of points)
      q.el.style.opacity = near && !near.has(q.label) ? ".15" : "";
    for (const s of springs) {
      const hit = near && s.pair.includes(p.label);
      s.el.style.opacity = near ? (hit ? "1" : ".06") : "";
      s.el.style.stroke = hit ? "var(--accent)" : "";
    }
  }
  const tip = $("#tip");
  tip.hidden = !p;
  if (p) {
    tip.textContent =
      p.label + " · " + p.count + " 篇" + (p.fixed ? " · 已固定" : "");
    tip.style.left =
      Math.max(
        0,
        Math.min(svg.clientWidth - tip.offsetWidth, p.x * factor + origin[0]),
      ) + "px";
    tip.style.top = Math.max(0, (p.y - p.r) * factor + origin[1] - 45) + "px";
  }
}
svg.onpointerover = (e) => {
  if (svg.classList.contains("overview")) return;
  if (!drag && e.pointerType === "mouse") highlight(FastMap.hit(e));
};
svg.onpointerleave = () => highlight();
function exportGraph(ext) {
  syncGeometry();
  const copy = svg.cloneNode(true);
  copy.classList.remove("accelerated", "overview", "compact");

  copy.setAttribute("width", svg.clientWidth);
  copy.setAttribute("height", svg.clientHeight);
  const orig = svg.querySelectorAll("*");
  copy.querySelectorAll("*").forEach((el, i) => {
    const s = getComputedStyle(orig[i]);
    for (const k of [
      "fill",
      "stroke",
      "font-family",
      "font-size",
      "font-weight",
      "opacity",
    ])
      el.style.setProperty(k, s.getPropertyValue(k));
    for (const a of [...el.attributes])
      if (a.name.startsWith("on")) el.removeAttribute(a.name);
  });
  copy.querySelectorAll('[display="none"]').forEach((el) => el.remove());
  copy.style.background = getComputedStyle(document.body).backgroundColor;
  const blob = new Blob([new XMLSerializer().serializeToString(copy)], {
    type: "image/svg+xml",
  });
  if (ext === "svg") download(blob, "mindgraph.svg");
  else {
    const img = new Image(),
      url = URL.createObjectURL(blob);
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width * 2;
      c.height = img.height * 2;
      const ctx = c.getContext("2d");
      ctx.fillStyle = copy.style.background;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => download(b, "mindgraph.png"));
    };
    img.onerror = () => {
      toast("图片导出失败");
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }
  dlg.close();
}
// Spatial hash limits collision checks to nearby cells on large graphs.
function largeTick(width, height) {
  const grid = new Map(),
    cell = 155;
  for (const p of points) {
    const a = clustered ? (p.type * Math.PI * 2) / types.length : 0;
    p.vx += ((clustered ? Math.cos(a) * width * 0.3 : 0) - p.x) * 0.003;
    p.vy += ((clustered ? Math.sin(a) * height * 0.3 : 0) - p.y) * 0.003;
    const u = Math.floor(p.x / cell),
      v = Math.floor(p.y / cell);
    for (let i = u - 1; i <= u + 1; i++)
      for (let j = v - 1; j <= v + 1; j++) {
        for (const q of grid.get(i * 100000 + j) || []) {
          const x = p.x - q.x || 0.01,
            y = p.y - q.y,
            d = Math.sqrt(x * x + y * y),
            f = (Math.max(0, p.r + q.r + 20 - d) * 0.28) / d;
          p.vx += x * f;
          p.vy += y * f;
          q.vx -= x * f;
          q.vy -= y * f;
        }
      }
    const key = u * 100000 + v;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(p);
  }
  for (const { a, b } of springs) {
    const f = 0.0009,
      x = (a.x - b.x) * f,
      y = (a.y - b.y) * f;
    a.vx -= x;
    b.vx += x;
    a.vy -= y;
    b.vy += y;
  }
  for (const p of points)
    if (!p.fixed && p !== drag?.p) {
      p.x = Math.max(
        -width / 2 + p.r,
        Math.min(width / 2 - p.r, p.x + (p.vx *= 0.55)),
      );
      p.y = Math.max(
        -height / 2 + p.r,
        Math.min(height / 2 - p.r, p.y + (p.vy *= 0.55)),
      );
    }
}
document.documentElement.dataset.theme = getSpace("mgTheme") || "light";
paintTheme();
startSpace();
if (data && !dlg.open) overview();
window.journalReady = true;
