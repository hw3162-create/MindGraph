// All positions live in 3D. The camera rotates about the origin before perspective projection.
const Orbit = (() => {
  function layout(nodes) {
    const groups = new Map();
    nodes.forEach((n) => {
      if (!groups.has(n.type)) groups.set(n.type, []);
      groups.get(n.type).push(n);
    });
    const centers = [...groups.keys()].sort((a, b) => a - b);
    const points = new Map();
    centers.forEach((type, i) => {
      const group = groups.get(type),
        a = (i * 2 * Math.PI) / centers.length - 0.92;
      const radius = centers.length === 1 ? 0 : 0.59;
      group.forEach((n, j) => {
        const spiral = j * 2.39996 + a;
        const r =
          (centers.length === 1 ? 0.94 : 0.41) * Math.sqrt(j / group.length);
        points.set(n, {
          x: radius * Math.cos(a) + r * Math.cos(spiral),
          y: radius * Math.sin(a) + r * Math.sin(spiral),
          z: 0.36 * Math.sin(2 * a) + 0.35 * Math.sin(spiral * 1.3),
        });
      });
    });
    return nodes.map((n, i) => ({ ...points.get(n), n, i }));
  }
  function project(points, w, h, yaw, pitch, zoom) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      a = Math.cos(pitch),
      b = Math.sin(pitch),
      scale = Math.min(w * 0.42, h * 0.4) * zoom;
    return points.map(({ x, y, z, n, i }) => {
      const side = c * x + s * z,
        depth = c * z - s * x,
        near = a * depth + b * y,
        p = 3 / (3 - near);
      return {
        x: w / 2 + side * scale * p,
        y: h / 2 + (a * y - b * depth) * scale * p,
        z: near,
        r:
          (4 + Math.min(10, Math.sqrt(n.refs.length) * 1.9)) *
          p *
          Math.sqrt(zoom),
        n,
        i,
      };
    });
  }
  return { layout, project };
})();
if (typeof module !== "undefined") module.exports = Orbit;
function cosmos() {
  const { nodes: stars, edges: links } = Timeline.graph(
    Engine.allowed(data, shown),
    data.edits,
  );
  const palette = [
    "#b8a0ff",
    "#86c6ff",
    "#ffc28e",
    "#ff9bca",
    "#73e5ce",
    "#79dced",
    "#f6d392",
    "#eaa3ff",
  ];
  modal(
    "3D 心理宇宙",
    stars.length
      ? `<section id="cosmos">
 <div id="sky"><canvas tabindex="0" aria-label="${tr("方向键旋转，使用加减键缩放", "Rotate with arrow keys and zoom with plus and minus")}"></canvas>
 <div class="skyStats">${stars.length} ${tr("节点", "nodes")} · ${links.length} ${tr("连接", "links")}</div>
 <div class="skyTools"><button id="spin">${tr("自动旋转", "Orbit")}</button>
 <button id="smaller" aria-label="${tr("缩小", "Zoom out")}">−</button><button id="larger" aria-label="${tr("放大", "Zoom in")}">＋</button>
 <button id="resetSky">${tr("复位", "Reset")}</button></div>
 </div><section id="starDetail">
 <select id="pickStar" aria-label="${tr("选择节点", "Select node")}">${stars.map((n, i) => `<option value="${i}">${esc(n.label)}</option>`).join("")}</select>
 <div id="starSummary"></div><div id="starRows"></div></section></section>
 <p class="skyHint">${tr("拖动或用方向键旋转，滚轮缩放，点击节点查看原文。按类别聚类，亮线为所选节点的关联。仅显示当前时段内可检索的记录，位置和距离不代表心理强度。", "Drag or use arrow keys to rotate. Scroll to zoom. Select a node to read its entries. Grouped by category, with selected links highlighted. Only eligible entries in the current period are shown. Distance has no psychological meaning.")}</p>`
      : journeyEmpty(),
  );
  if (!stars.length) return;
  const root = $("#cosmos"),
    canvas = $("#sky canvas"),
    ctx = canvas.getContext("2d"),
    pick = $("#pickStar"),
    spin = $("#spin");
  const pts = Orbit.layout(stars),
    index = new Map(stars.map((n, i) => [n.label, i]));
  const lines = links.map((e) => ({
    a: index.get(e.pair[0]),
    b: index.get(e.pair[1]),
    edge: e,
  }));
  let w = 0,
    h = 0,
    yaw = 0,
    pitch = 0,
    zoom = 1,
    active = 0,
    hot = -1,
    drag = null,
    frame = 0,
    last = 0,
    projected = [],
    playing = false;
  const tau = Math.PI * 2;
  const bg = document.createElement("canvas");
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    const d = Math.min(devicePixelRatio, 2);
    canvas.width = w * d;
    canvas.height = h * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    bg.width = canvas.width;
    bg.height = canvas.height;
    const sky = bg.getContext("2d");
    sky.scale(d, d);
    let seed = 719;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < (w * h) / 600; i++) {
      const x = rand() * w,
        y = rand() * h;
      sky.fillStyle = "rgba(202,222,255," + (0.1 + rand() * 0.64) + ")";
      sky.beginPath();
      sky.arc(x, y, rand() ** 4 * 1.15 + 0.25, 0, tau);
      sky.fill();
    }
    draw();
  }
  function circle(p, r) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, tau);
  }
  function draw() {
    if (!w || !h) return;
    canvas.dataset.angle = yaw.toFixed(3);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(bg, 0, 0, w, h);
    const projectedScale = Math.min(w, h) * zoom;
    ctx.strokeStyle = "rgba(181,195,255,.13)";
    ctx.lineWidth = 1;
    for (const angle of [-0.4, 0.46]) {
      ctx.beginPath();
      ctx.ellipse(
        w / 2,
        h / 2,
        projectedScale * 0.55,
        projectedScale * (0.14 + 0.08 * Math.sin(pitch + angle)),
        angle + 0.12 * Math.sin(yaw),
        0,
        tau,
      );
      ctx.stroke();
    }
    projected = Orbit.project(pts, w, h, yaw, pitch, zoom);
    const focus = hot >= 0 ? hot : active,
      nearby = new Set([focus]);
    for (const highlight of [false, true]) {
      ctx.beginPath();
      for (const { a, b } of lines) {
        if ((a === focus || b === focus) !== highlight) continue;
        if (highlight) {
          nearby.add(a);
          nearby.add(b);
        }
        const p = projected[a],
          q = projected[b];
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
      }
      ctx.strokeStyle = highlight
        ? "rgba(183,226,255,.72)"
        : links.length > 350
          ? "rgba(159,176,255,.055)"
          : "rgba(159,176,255,.23)";
      ctx.lineWidth = highlight ? 1.4 : 0.8;
      ctx.stroke();
    }
    const order = projected.slice().sort((a, b) => a.z - b.z);
    for (const p of order) {
      const col = palette[p.n.type],
        selected = p.i === focus;
      if (p.x < -40 || p.x > w + 40 || p.y < -40 || p.y > h + 40) continue;
      const r = stars.length > 180 && !selected ? p.r * 0.55 : p.r;
      ctx.globalAlpha = nearby.has(p.i) ? 1 : Math.min(0.92, 0.72 + p.z * 0.28);
      if (stars.length < 160 || selected) {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.6);
        g.addColorStop(0, col + "98");
        g.addColorStop(1, col + "00");
        ctx.fillStyle = g;
        circle(p, r * 3.6);
        ctx.fill();
        const body = ctx.createRadialGradient(
          p.x - r * 0.35,
          p.y - r * 0.4,
          0,
          p.x,
          p.y,
          r,
        );
        body.addColorStop(0, "#ffffff");
        body.addColorStop(0.45, col);
        body.addColorStop(1, col + "9b");
        ctx.fillStyle = body;
      } else ctx.fillStyle = col;
      circle(p, r);
      ctx.fill();
      if (selected) {
        circle(p, r + 5);
        ctx.strokeStyle = "#edfaff";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    const boxes = [];
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const p of [
      projected[focus],
      ...projected
        .filter((p) => p.i !== focus)
        .sort((a, b) => Number(nearby.has(b.i)) - Number(nearby.has(a.i))),
    ]) {
      if (boxes.length > 26) break;
      if (p.x < 0 || p.y < 0 || p.x > w || p.y > h) continue;
      const main = p.i === focus;
      ctx.font = main ? "bold 15px system-ui" : "13px system-ui";
      const label =
        p.n.label.length > 12 ? p.n.label.slice(0, 11) + "…" : p.n.label;
      const half = ctx.measureText(label).width / 2 + 5;
      const x = Math.max(half, Math.min(w - half, p.x)),
        y = p.y + p.r + 17;
      if (
        !main &&
        (y > h - 45 ||
          boxes.some(
            (b) => Math.abs(b.x - x) < b.half + half && Math.abs(b.y - y) < 20,
          ))
      )
        continue;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#111932";
      ctx.strokeText(label, x, y);
      ctx.fillStyle = main ? "white" : nearby.has(p.i) ? "#ebf5ff" : "#c0c9e5";
      ctx.fillText(label, x, y);
      boxes.push({ x, y, half });
    }
  }
  function choose(i) {
    active = i;
    pick.value = String(i);
    hot = -1;
    const n = stars[i],
      connections = lines.filter((l) => l.a === i || l.b === i);
    $("#starSummary").innerHTML =
      `<h3><i style="background:${palette[n.type]}"></i>${esc(n.label)}</h3>
   <small>${types[n.type]} · ${n.refs.length} ${tr("篇日记", "entries")} · ${connections.length} ${tr("个关联", "links")}</small>
   <div class="actions">${connections
     .slice(0, 12)
     .map(({ a, b, edge }) => {
       const j = a === i ? b : a;
       return `<button data-neighbor="${j}">${esc(stars[j].label)} · ${edge.count}${edge.ok ? " ✓" : ""}</button>`;
     })
     .join("")}</div>`;
    journeySources($("#starRows"), n.refs);
    $("#starDetail").scrollTop = 0;
    draw();
  }
  function animate(t) {
    if (!playing || !root.isConnected || !dlg.open || locked) {
      pause();
      return;
    }
    if (last) yaw += Math.min(t - last, 60) * 0.00018;
    last = t;
    draw();
    frame = requestAnimationFrame(animate);
  }
  function pause() {
    playing = false;
    cancelAnimationFrame(frame);
    last = 0;
    spin.textContent = tr("自动旋转", "Orbit");
  }
  spin.onclick = () => {
    if (playing) return pause();
    playing = true;
    spin.textContent = tr("暂停", "Pause");
    frame = requestAnimationFrame(animate);
  };
  pick.onchange = () => choose(Number(pick.value));
  $("#starSummary").onclick = (e) => {
    const b = e.target.closest("[data-neighbor]");
    if (b) choose(+b.dataset.neighbor);
  };
  function hit(e) {
    const box = canvas.getBoundingClientRect();
    let found = -1,
      z = -Infinity;
    for (const p of projected)
      if (
        Math.hypot(p.x - e.clientX + box.left, p.y - e.clientY + box.top) <
          Math.max(13, p.r + 5) &&
        p.z > z
      ) {
        found = p.i;
        z = p.z;
      }
    return found;
  }
  canvas.onpointerdown = (e) => {
    pause();
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, yaw, pitch, id: e.pointerId };
    hot = -1;
  };
  canvas.onpointermove = (e) => {
    if (drag && drag.id === e.pointerId) {
      yaw = drag.yaw + (e.clientX - drag.x) * 0.009;
      pitch = drag.pitch - (e.clientY - drag.y) * 0.009;
      draw();
    } else if (!drag) {
      const i = hit(e);
      if (i !== hot) {
        hot = i;
        canvas.style.cursor = i < 0 ? "grab" : "pointer";
        draw();
      }
    }
  };
  canvas.onpointerup = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const i = hit(e);
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5 && i >= 0)
      choose(i);
    drag = null;
  };
  canvas.onpointercancel = () => {
    drag = null;
  };
  canvas.onpointerleave = () => {
    hot = -1;
    draw();
  };
  function magnify(k) {
    zoom = Math.max(0.45, Math.min(3, zoom * k));
    draw();
  }
  canvas.onwheel = (e) => {
    e.preventDefault();
    magnify(e.deltaY > 0 ? 0.91 : 1.1);
  };
  $("#smaller").onclick = () => magnify(0.85);
  $("#larger").onclick = () => magnify(1.18);
  $("#resetSky").onclick = () => {
    pause();
    yaw = pitch = 0;
    zoom = 1;
    choose(0);
  };
  canvas.onkeydown = (e) => {
    const keys = {
      ArrowLeft: () => (yaw -= 0.14),
      ArrowRight: () => (yaw += 0.14),
      ArrowUp: () => (pitch += 0.14),
      ArrowDown: () => (pitch -= 0.14),
      "+": () => magnify(1.15),
      "-": () => magnify(0.85),
    };
    if (Object.hasOwn(keys, e.key)) {
      e.preventDefault();
      pause();
      keys[e.key]();
      draw();
    }
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const changed = new MutationObserver(() => {
    if (!root.isConnected || !dlg.open) {
      pause();
      observer.disconnect();
      changed.disconnect();
    }
  });
  changed.observe(dlg, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["open"],
  });
  choose(0);
  resize();
}
