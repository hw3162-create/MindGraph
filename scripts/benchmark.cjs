// Launch a fresh, isolated browser context for each trial.
const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
  });
  console.log(b.version());
  const results = {};
  try {
    for (let trial = 0; trial < 5; trial++)
      for (const [n, k] of [
        [500, 1],
        [1000, 1],
        [1000, 4],
      ]) {
        const p = await b.newPage({
          viewport: { width: 1280, height: 800 },
          reducedMotion: "no-preference",
        });
        const errors = [];
        p.on("pageerror", (e) => errors.push(e.message));
        await p.goto(
          "http://127.0.0.1:" +
            Number(process.env.MINDGRAPH_PORT || 5187) +
            "/",
        );
        await p.waitForFunction(() => steps === 0);
        let obs = await p.evaluate(
          async ({ n, k }) => {
            const raf = () =>
              new Promise((r) =>
                requestAnimationFrame(() => r(performance.now())),
              );
            const rows = Array.from({ length: n * k }, (_, i) => {
              const j = i % n,
                l = (j + [1, 7, 19, 31][Math.floor(i / n)]) % n;
              return {
                date: "2026-10-10",
                text: "虚构",
                tags: [
                  ["节点" + j, j % 5],
                  ["节点" + l, l % 5],
                ],
              };
            });
            const t = performance.now();
            data = { rows, edits: {} };
            initPeriod();
            build();
            const buildMs = performance.now() - t;
            const stamps = [await raf()];
            for (let i = 0; i < 16; i++) stamps.push(await raf());
            const fps = 16000 / (stamps.at(-1) - stamps[0]);
            const zoom = [];
            for (let i = 0; i < 5; i++) {
              const at = performance.now();
              svg.dispatchEvent(
                new WheelEvent("wheel", { deltaY: i % 2 ? 10 : -10 }),
              );
              zoom.push((await raf()) - at);
            }
            const rest = [];
            while (steps > 0) await raf();
            for (let i = 0; i < 5; i++) {
              const at = performance.now();
              svg.dispatchEvent(
                new WheelEvent("wheel", { deltaY: i % 2 ? 10 : -10 }),
              );
              rest.push((await raf()) - at);
            }
            return [
              nodes.length,
              edges.length,
              buildMs,
              fps,
              zoom.sort((a, b) => a - b)[2],
              rest.sort((a, b) => a - b)[2],
            ].map((x) => +x.toFixed(1));
          },
          { n, k },
        );
        assert.deepEqual(errors, []);
        assert.deepEqual(obs.slice(0, 2), [n, n * k]);
        (results[n + "/" + k * n] ??= []).push(obs.slice(2));
        console.log(
          await p.getAttribute("#map", "data-renderer"),
          trial + 1,
          obs.join(" "),
        );
        await p.close();
      }
    for (const [name, arr] of Object.entries(results))
      console.log(
        name,
        "median build ms, callback fps, zoom next frame ms during/after layout",
        arr[0].map((_, i) => arr.map((row) => row[i]).sort((a, b) => a - b)[2]),
      );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
