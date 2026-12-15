// A GPU layer replaces dense SVG links and overview dots. SVG remains the accessible
// interaction layer and the source of vector exports. Fall back to canvas or SVG.
const FastMap = (() => {
  let canvas,
    gl,
    ctx,
    buffer,
    program,
    failed = false,
    coords = new Float32Array(0),
    hover = -1;
  const palette = colors.map((c) =>
    [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255),
  );
  function init() {
    canvas = document.createElement("canvas");
    canvas.className = "raster";
    canvas.setAttribute("aria-hidden", "true");
    svg.before(canvas);
    gl = canvas.getContext("webgl", { alpha: true, antialias: true });
    if (!gl) {
      ctx = canvas.getContext("2d");
      return;
    }
    canvas.addEventListener("webglcontextlost", () => {
      failed = true;
      position();
    });
    program = gl.createProgram();
    for (const [kind, src] of [
      [
        gl.VERTEX_SHADER,
        `
    attribute vec3 pos; attribute vec4 ink;
    uniform vec2 size; varying vec4 color;
    void main(){gl_Position=vec4(pos.xy/size*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    gl_PointSize=pos.z;color=ink;}`,
      ],
      [
        gl.FRAGMENT_SHADER,
        `precision mediump float; varying vec4 color; uniform bool dots;
    void main(){if(dots && length(gl_PointCoord-vec2(.5))>.5) discard; gl_FragColor=color;}`,
      ],
    ]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error("WebGL unavailable");
    gl.useProgram(program);
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [name, count, offset] of [
      ["pos", 3, 0],
      ["ink", 4, 12],
    ]) {
      const i = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, count, gl.FLOAT, false, 28, offset);
    }
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(
      gl.SRC_ALPHA,
      gl.ONE_MINUS_SRC_ALPHA,
      gl.ONE,
      gl.ONE_MINUS_SRC_ALPHA,
    );
  }
  function draw(compact) {
    const on = !failed && (points.length >= 300 || springs.length >= 900);
    if (canvas) canvas.hidden = !on;
    if (!on) return false;
    try {
      if (!canvas) init();
      const ratio = Math.min(1.5, devicePixelRatio || 1),
        w = Math.round(svg.clientWidth * ratio),
        h = Math.round(svg.clientHeight * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      if (!w || !h) return false;
      const count = (springs.length * 2 + points.length) * 7;
      if (coords.length < count) coords = new Float32Array(count);
      const link = night() ? [0.56, 0.64, 0.56] : [0.43, 0.51, 0.44],
        active = night() ? [0.85, 0.63, 0.49] : [0.62, 0.38, 0.28],
        name = points[hover]?.label || sel;
      let n = 0;
      function push(p, r, color, a) {
        coords[n++] = p.sx;
        coords[n++] = p.sy;
        coords[n++] = r;
        coords[n++] = color[0];
        coords[n++] = color[1];
        coords[n++] = color[2];
        coords[n++] = a;
      }
      for (const p of points) {
        p.sx = (origin[0] + p.x * factor) * ratio;
        p.sy = (origin[1] + p.y * factor) * ratio;
      }
      for (const { a, b, ok } of springs) {
        if (!a.show || !b.show) continue;
        const selected = a.label === name || b.label === name;
        const alpha =
          !a.visible || !b.visible
            ? 0.035
            : selected
              ? 0.88
              : ok
                ? 0.56
                : hover >= 0
                  ? 0.08
                  : 0.26;
        const c = selected || ok ? active : link;
        push(a, 1, c, alpha);
        push(b, 1, c, alpha);
      }
      const end = n;
      if (compact)
        for (const p of points)
          if (p.show && p.label !== sel)
            push(
              p,
              Math.max(3, 2 * p.r * factor * ratio),
              marked.has(p.label) ? active : palette[p.type],
              p.visible ? 0.94 : 0.12,
            );
      if (gl) {
        gl.viewport(0, 0, w, h);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(gl.getUniformLocation(program, "size"), w, h);
        gl.bufferData(gl.ARRAY_BUFFER, coords.subarray(0, n), gl.DYNAMIC_DRAW);
        const mode = gl.getUniformLocation(program, "dots");
        gl.uniform1i(mode, 0);
        gl.drawArrays(gl.LINES, 0, end / 7);
        gl.uniform1i(mode, 1);
        gl.drawArrays(gl.POINTS, end / 7, (n - end) / 7);
      } else {
        ctx.clearRect(0, 0, w, h);
        // Batch paths of identical style in software mode.
        const groups = new Map();
        for (let i = 0; i < n; i += i < end ? 14 : 7) {
          const key = [
            i < end ? 0 : 1,
            ...coords.subarray(i + 3, i + 7),
          ].join();
          let path = groups.get(key);
          if (!path) {
            path = new Path2D();
            groups.set(key, path);
          }
          const x = coords[i],
            y = coords[i + 1],
            r = coords[i + 2] / 2;
          if (i < end) {
            path.moveTo(x, y);
            path.lineTo(coords[i + 7], coords[i + 8]);
          } else {
            path.moveTo(x + r, y);
            path.arc(x, y, r, 0, Math.PI * 2);
          }
        }
        for (const [key, path] of groups) {
          const [dots, r, g, b, a] = key.split(",").map(Number);
          ctx.fillStyle = ctx.strokeStyle =
            "rgba(" + [r * 255, g * 255, b * 255, a].join() + ")";
          if (dots) ctx.fill(path);
          else ctx.stroke(path);
        }
      }
      svg.dataset.renderer = gl ? "webgl" : "canvas";
      return true;
    } catch {
      failed = true;
      if (canvas) canvas.hidden = true;
      return false;
    }
  }
  function hit(e) {
    const id = e.target.closest("[data-index]")?.dataset.index;
    if (id !== undefined || !svg.classList.contains("overview")) return id;
    const box = svg.getBoundingClientRect();
    let best = Infinity,
      index;
    points.forEach((p, i) => {
      if (!p.visible) return;
      const d = Math.hypot(
        e.clientX - box.left - origin[0] - factor * p.x,
        e.clientY - box.top - origin[1] - factor * p.y,
      );
      if (d < best && d <= Math.max(6, p.r * factor)) {
        index = String(i);
        best = d;
      }
    });
    return index;
  }
  return {
    draw,
    hit,
    hover(i) {
      hover = i === undefined ? -1 : Number(i);
    },
  };
})();
