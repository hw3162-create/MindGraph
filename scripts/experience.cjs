const assert = require("node:assert/strict"),
  pw = require("playwright-core"),
  path = require("node:path");
const origin =
  "http://127.0.0.1:" + Number(process.env.MINDGRAPH_PORT || 5187) + "/";
async function check(engine) {
  const b = await pw[engine].launch(
    process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {},
  );
  try {
    const p = await b.newPage({
      viewport: { width: 1440, height: 900 },
      locale: "zh-CN",
      reducedMotion: "reduce",
    });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.on("dialog", (d) => d.accept());
    p.setDefaultTimeout(20000);
    async function snap(name) {
      if (process.env.MG_PREVIEW)
        await p.screenshot({
          path: path.join(process.env.MG_PREVIEW, name + ".jpg"),
          quality: 86,
        });
    }
    await p.goto(origin);
    await p.waitForSelector("#map [data-index]");
    assert.equal(await p.locator("#ticks > span").count(), 3);
    await snap("home");
    await p.click("#tour");
    await p.click("#tryTime");
    await p.waitForFunction(() => kind === "time" && shown.length === 7);
    await p.click("#network");
    await p.click("#lang");
    assert.equal(await p.getAttribute("html", "lang"), "en");
    await p.waitForFunction(() =>
      document.getElementById("network").textContent.includes("Mind map"),
    );
    await p.click("#lang");
    await p.click("nav [onclick='mirror()']");
    await p.waitForSelector("#reflection");
    await snap("mirror");
    await p.fill("#reflection", "虚构的观察");
    await p.click("#accept");
    await p.waitForFunction(() => data.memories[0].text === "虚构的观察");
    await p.evaluate(() => {
      startSpace("temporary");
      compose();
    });
    await p.setInputFiles("#editor input[type=file]", {
      name: "fiction.md",
      mimeType: "text/markdown",
      buffer: Buffer.from("---\ndate: 2026-01-18\n---\n散步"),
    });
    await p.waitForFunction(() =>
      document.querySelector("#editor textarea").value.includes("2026-01-18"),
    );
    assert.equal(await p.isChecked("#editor [name=skip]"), true);
    await p.click("#editor .primary");
    await p.click("#review .primary");
    await p.waitForFunction(
      () => data.rows[0]?.excluded && data.rows[0].date === "2026-01-18",
    );
    await p.evaluate(() => {
      data.rows = Array.from({ length: 1000 }, (_, i) => ({
        date: "2026-01-01",
        text: "虚构",
        tags: [
          ["测试" + i, i % 5],
          ["测试" + ((i + 1) % 1000), (i + 1) % 5],
        ],
      }));
      initPeriod();
      build();
    });
    await p.waitForFunction(() => steps === 0);
    const renderer = await p.getAttribute("#map", "data-renderer");
    console.log(engine, renderer);
    assert.ok(["webgl", "canvas", "svg"].includes(renderer));
    await snap("large");
    const target = await p.evaluate(() => {
      const rect = svg.getBoundingClientRect();
      for (let i = 1; i < points.length; i++) {
        const x = rect.left + origin[0] + points[i].x * factor,
          y = rect.top + origin[1] + points[i].y * factor;
        if (
          document.elementFromPoint(x, y) === svg &&
          FastMap.hit({ target: svg, clientX: x, clientY: y }) === String(i)
        )
          return [x, y, points[i].label];
      }
      return null;
    });
    if (await p.evaluate(() => svg.classList.contains("overview"))) {
      assert.ok(target);
      await p.mouse.click(target[0], target[1]);
      await p.waitForFunction((label) => sel === label, target[2]);
    }
    const download = p.waitForEvent("download");
    await p.evaluate(() => exportGraph("svg"));
    assert.equal((await download).suggestedFilename(), "mindgraph.svg");
    await p.evaluate(() => {
      data.rows[0].date = "2024-12-30";
      initPeriod();
      build();
    });
    assert.deepEqual(
      await p
        .locator("#ticks > span")
        .allTextContents()
        .then((values) => [values[0], values.at(-1)]),
      ["2024-12-30", "2026-01-01"],
    );
    await p.evaluate(() => startSpace("series"));
    await p.waitForFunction(() => data.rows.length === 90);
    for (const width of [390, 768, 1280]) {
      await p.setViewportSize({ width, height: 820 });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        "app overflow " + width,
      );
      if (width === 390) await snap("phone");
    }
    const demo = await b.newPage({
      viewport: { width: 1280, height: 820 },
      locale: "en-US",
    });
    demo.on("pageerror", (e) => errors.push(e.message));
    await demo.route("**/*", (r) => {
      const f = new URL(r.request().url()).pathname.slice(1);
      if (!["index.html", "demo.css", "demo.js"].includes(f)) {
        errors.push("unexpected request " + f);
        return r.abort();
      }
      return r.fulfill({ path: path.resolve("demo", f) });
    });
    await demo.goto("http://127.0.0.1:5171/index.html");
    await demo.waitForSelector("#map [data-id]");
    assert.equal(await demo.textContent("#name"), "Walk");
    if (process.env.MG_PREVIEW)
      await demo.screenshot({
        path: path.join(process.env.MG_PREVIEW, "demo.jpg"),
      });
    await demo.click("#locale");
    await demo.click("#tabs [data-n='4']");
    await demo.click("#map [data-id='1']");
    assert.equal(await demo.textContent("#name"), "汇报");
    assert.equal(await demo.locator("#entries article").count(), 2);
    await demo.setViewportSize({ width: 375, height: 780 });
    assert.equal(
      await demo.evaluate(() => localStorage.length + sessionStorage.length),
      0,
    );
    assert.ok(
      await demo.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    assert.deepEqual(errors, []);
    console.log(
      "Guide, bilingual controls, mirror, import, graph and isolated demo OK",
    );
  } finally {
    await b.close();
  }
}
check(process.argv[2] || "chromium").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
