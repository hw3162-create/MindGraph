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
  localStorage.mgTheme = document.documentElement.dataset.theme;
  paintTheme();
}
function paintTheme() {
  $("#theme").textContent = night() ? "☀" : "☾";
  $("#theme").title = night() ? "切换浅色模式" : "切换深色模式";
  $("#theme").setAttribute("aria-label", $("#theme").title);
}
function regroup() {
  clustered = !clustered;
  $("#cluster").setAttribute("aria-pressed", clustered);
  $("#cluster").textContent = clustered ? "返回关系图" : "分类聚类";
  animate();
}
function layout() {
  const old = new Map(points.map((p) => [p.label, p]));
  points = nodes.map(({ label, refs, type }, i) => {
    const a = i * 2.4,
      r = 65 * Math.sqrt(i),
      prev = old.get(label);
    return {
      label,
      type,
      x: prev?.x ?? Math.cos(a) * r * 1.4,
      y: prev?.y ?? Math.sin(a) * r * 0.8,
      vx: 0,
      vy: 0,
      r: Math.min(62, 30 + refs.length * 6),
    };
  });
  const lookup = new Map(points.map((p) => [p.label, p]));
  springs = edges.map((e) => ({
    ...e,
    a: lookup.get(e.pair[0]),
    b: lookup.get(e.pair[1]),
  }));
  draw();
  animate();
}
function bounds() {
  const w = svg.clientWidth,
    h = svg.clientHeight;
  const small = w < 560;
  const stretch = Math.max(1, Math.sqrt(points.length / 18));
  const width = (small ? 530 : 910) * stretch,
    height = (small ? 570 : 480) * stretch;
  factor =
    Math.min((w - 16) / width, (h - (small ? 168 : 145)) / height) * zoom;
  origin = [w / 2 + dx, h / 2 + dy + (small ? 3 : 13)];
  return { width, height };
}
function tick() {
  const { width, height } = bounds();
  const anchors = [
    [0, 0],
    [-0.31, -0.23],
    [0.31, -0.23],
    [-0.31, 0.23],
    [0.31, 0.23],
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
        (d - 135) *
        (clustered ? 0.001 : 0.012) *
        (ok ? 2 : 1) *
        Math.sqrt(count),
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
    if (p === drag?.p) continue;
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
        if (a !== drag?.p) {
          a.x -= x * delta;
          a.y -= y * delta;
        }
        if (b !== drag?.p) {
          b.x += x * delta;
          b.y += y * delta;
        }
      }
    }
    for (const p of points) {
      if (p === drag?.p) continue;
      p.x = Math.sign(p.x) * Math.min(Math.abs(p.x), width / 2 - p.r - 10);
      p.y = Math.sign(p.y) * Math.min(Math.abs(p.y), height / 2 - p.r - 10);
    }
  }
}
function animate() {
  cancelAnimationFrame(frame);
  if (!points.length) {
    draw();
    return;
  }
  steps = points.length > 120 ? 32 : 105;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function run() {
    for (let i = 0; i < (reduced ? steps : 2); i++) tick();
    steps -= reduced ? steps : 2;
    position();
    if (steps > 0) frame = requestAnimationFrame(run);
  }
  run();
}
function position() {
  bounds();
  const scene = svg.firstElementChild;
  if (!scene) return;
  scene.setAttribute(
    "transform",
    `translate(${origin.join(" ")}) scale(${factor})`,
  );
  points.forEach((p) =>
    p.el.setAttribute("transform", `translate(${p.x} ${p.y})`),
  );
  springs.forEach(({ a, b, el }) =>
    el.setAttribute("d", `M${a.x} ${a.y} L${b.x} ${b.y}`),
  );
  $("#pct").textContent = Math.round(zoom * 100) + "%";
}
function draw() {
  if (!nodes) return;
  const query = $("#search").value.trim();
  const circles = points
    .map((p, i) => {
      const { r, label, type } = p,
        c = colors[type],
        on = sel === label;
      p.visible = (filter < 0 || filter === type) && label.includes(query);
      const chunks =
        Array.from(label)
          .join("")
          .match(/.{1,6}/gu) || [];
      return `<g data-index="${i}" role="button" tabindex="0" aria-label="${esc(label)}" opacity="${p.visible ? 1 : 0.09}" onkeydown="if(event.key==='Enter')pick(${i})" style="--tone:${c}">
   ${on ? `<circle r="${r + 12}" fill="${c}1f" stroke="${c}" stroke-dasharray="2 5"/><circle r="${r + 6}" fill="none" stroke="${c}"/>` : ""}
   <circle r="${r}" class="${on ? "chosen" : "orb"}" stroke="${c}" stroke-width="1.6"/>
   ${chunks.map((line, j) => `<text fill="${on ? "white" : "var(--ink)"}" text-anchor="middle" y="${6 + 17 * (j - (chunks.length - 1) / 2)}" font-size="${Math.min(on ? 22 : 17, (r * 1.78) / line.length)}" font-weight="600">${esc(line)}</text>`).join("")}</g>`;
    })
    .join("");
  const lines = springs
    .map(
      ({ a, b, pair, count, ok }) =>
        `<path fill="none" stroke="${pair.includes(sel) ? "var(--focus)" : "var(--link)"}" opacity="${a.visible && b.visible ? 0.88 : 0.08}" stroke-width="${Math.min(4, count + 0.65)}" stroke-dasharray="${ok ? "none" : "5 5"}"/>`,
    )
    .join("");
  svg.innerHTML = "<g>" + lines + circles + "</g>";
  const children = svg.firstElementChild.children;
  springs.forEach((e, i) => (e.el = children[i]));
  points.forEach((p, i) => (p.el = children[springs.length + i]));
  position();
  $("#legend").innerHTML = types
    .map(
      (t, i) =>
        `<button class="flat ${filter === i ? "active" : ""}" onclick="filter=filter===${i}?-1:${i};draw()"><i class="key" style="--c:${colors[i]}"></i>${t}</button>`,
    )
    .join("");
}
function reset() {
  dx = dy = 0;
  zoom = 1;
  filter = -1;
  $("#search").value = "";
  draw();
}
function scale(v) {
  zoom = Math.max(0.25, Math.min(6, zoom * v));
  position();
}
svg.onpointerdown = (e) => {
  const i = e.target.closest("[data-index]")?.dataset.index;
  drag = { p: points[i], i, x: e.clientX, y: e.clientY, dx, dy };
  svg.setPointerCapture(e.pointerId);
};
svg.onpointermove = (e) => {
  if (!drag) return;
  const x = e.clientX - drag.x,
    y = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(x, y) < 4) return;
  drag.moved = true;
  if (drag.p) {
    const box = svg.getBoundingClientRect();
    Object.assign(drag.p, {
      x: (e.clientX - box.left - origin[0]) / factor,
      y: (e.clientY - box.top - origin[1]) / factor,
      vx: 0,
      vy: 0,
    });
    animate();
  } else {
    dx = drag.dx + x;
    dy = drag.dy + y;
    position();
  }
};
svg.onpointerup = () => {
  const d = drag;
  drag = null;
  if (d?.p && !d.moved) pick(+d.i);
  if (d?.p && d.moved) animate();
};
svg.onlostpointercapture = () => (drag = null);
svg.onwheel = (e) => {
  e.preventDefault();
  scale(e.deltaY > 0 ? 0.9 : 1.1);
};
window.onresize = animate;
document.documentElement.dataset.theme = localStorage.mgTheme || "light";
paintTheme();
load();
