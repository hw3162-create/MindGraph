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
    await p.waitForSelector("#beginEntry");
    await p.evaluate(() => document.fonts.ready);
    assert.equal(await p.locator("nav [data-route]").count(), 7);
    await snap("home");
    await p.click("#lang");
    await p.click("#theme");
    await p.waitForSelector('html[data-theme="dark"] #dayPage');
    await snap("homeDark");
    await p.click("#theme");
    await p.click("#lang");
    await p.click("[data-recent='0']");
    await p.waitForSelector(".entry.reading");
    await snap("journal");
    await p.locator(".entryMore summary").first().click();
    await p.locator(".entryMore [data-action='3']").first().click();
    assert.ok(await p.evaluate(() => data.rows[0].pinned));
    await p.click('.pageTabs [onclick="memories()"]');
    await p.waitForSelector('dialog[data-surface="重点记忆"]');
    await p.click("#todayNav");
    await p.click('#dayMap [data-topic="1"]');
    await p.waitForFunction(() => !dlg.open && sel === nodes[1].label);
    await p.click("#network");
    await snap("map");
    await p.click("#cosmosNav");
    await p.waitForSelector("#sky canvas");
    await snap("cosmos");
    const sky = p.locator("#sky canvas");
    await sky.focus();
    await p.keyboard.press("ArrowRight");
    assert.notEqual(await sky.getAttribute("data-angle"), "0.000");
    await p.click("#resetSky");
    assert.equal(await sky.getAttribute("data-angle"), "0.000");
    await p.selectOption("#pickStar", "1");
    assert.ok(await p.locator("#starRows .box").count());
    await p.click("#starSummary button");
    assert.notEqual(await p.inputValue("#pickStar"), "1");
    await p.click("#spin");
    await p.waitForFunction(
      () => document.querySelector("#sky canvas").dataset.angle !== "0.000",
    );
    await p.click('nav [onclick="lifeStory()"]');
    await p.waitForSelector(".moment");
    await snap("life");
    assert.ok(await p.isDisabled("#lifeAI"));
    await p.click('[data-life="practice"]');
    await p.locator(".moment").last().click();
    assert.ok(await p.locator("#momentText .box").count());
    await p.click("#toAnnual");
    assert.equal(await p.locator("#monthBars button").count(), 12);
    assert.equal(await p.locator("#yearDays .logged").count(), 90);
    await snap("annual");
    await p.click('[data-month="10"]');
    await p.waitForSelector("#yearEvidence[open] .box");
    await p.fill("#yearNote", "虚构观察");
    const [reportDownload] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#exportYear"),
    ]);
    assert.equal(reportDownload.suggestedFilename(), "MindGraph-2026.md");
    assert.ok(
      require("node:fs")
        .readFileSync(await reportDownload.path(), "utf8")
        .includes("虚构观察"),
    );
    await p.click("#storeYear");
    await p.waitForFunction(() => data.yearNotes?.["2026"] === "虚构观察");
    await p.evaluate(() => yearBook());
    assert.equal(await p.inputValue("#yearNote"), "虚构观察");
    await p.click("#deleteYear");
    await p.waitForFunction(() => !data.yearNotes?.["2026"]);
    await p.evaluate(() => {
      data.noMemory = true;
      lifeStory();
    });
    assert.equal(await p.locator("#lifeAI").count(), 0);
    await p.evaluate(() => {
      yearBook();
    });
    assert.equal(await p.locator("#annual").count(), 0);
    await p.evaluate(() => {
      data.noMemory = false;
    });
    await p.setViewportSize({ width: 390, height: 820 });
    for (const fn of ["overview", "cosmos", "lifeStory", "yearBook"]) {
      await p.evaluate((k) => window[k](), fn);
      await p.waitForFunction(() => dlg.clientWidth > 0);
      assert.ok(
        await p.evaluate(() => dlg.scrollWidth <= dlg.clientWidth + 1),
        "overflow " + fn,
      );
      await snap("mobile" + fn);
    }
    await p.click('header [data-icon="panel"]');
    await p.click("#todayNav");
    await p.waitForSelector("#dayPage");
    await p.click('header [data-icon="panel"]');
    await p.click('nav [data-route="日记"]');
    await p.waitForSelector("#entries");
    await snap("journalMobile");
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.evaluate(() => dlg.close());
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
    await p.click('.pageTabs [onclick="patterns()"]');
    await snap("insights");
    await p.click('.pageTabs [onclick="yearBook()"]');
    await p.waitForSelector("#annual");
    await p.click('.pageTabs [onclick="mirror()"]');
    await p.waitForSelector("#reflection");
    await snap("mirror");
    await p.fill("#reflection", "虚构的观察");
    await p.click("#accept");
    await p.waitForFunction(() => data.memories[0].text === "虚构的观察");
    await p.evaluate(() => {
      startSpace("temporary");
      compose();
    });
    await p.fill("#editor textarea", "虚构的原稿");
    const sample = {
      name: "fiction.md",
      mimeType: "text/markdown",
      buffer: Buffer.from("---\ndate: 2026-01-18\n---\n散步"),
    };
    await snap("writing");
    await p.click("#focusWrite");
    await p.selectOption("#paperStyle", "large");
    assert.equal(
      await p
        .locator("#editor textarea")
        .evaluate((el) => getComputedStyle(el).fontSize),
      "24px",
    );
    assert.ok(
      await p
        .locator("#editor textarea")
        .evaluate((el) => el.clientWidth >= Math.min(600, innerWidth - 90)),
    );
    await snap("focus");
    await p.keyboard.press("Escape");
    assert.equal(
      await p.locator("#focusWrite").getAttribute("aria-pressed"),
      "false",
    );
    assert.equal(await p.inputValue("#editor textarea"), "虚构的原稿");
    await p.click("#fileOptions summary");
    await p.setInputFiles("#editor input[type=file]", sample);
    await p.click("#cancelImport");
    await snap("editor");
    assert.equal(await p.inputValue("#editor textarea"), "虚构的原稿");
    assert.equal(await p.isChecked("#editor [name=skip]"), false);
    await p.setInputFiles("#editor input[type=file]", [
      sample,
      { ...sample, name: "broken.json" },
      { ...sample, name: "duplicate.md" },
      { ...sample, name: "long.md", buffer: Buffer.from("x".repeat(6001)) },
    ]);
    await p.waitForSelector("#importPanel");
    assert.equal(await p.locator("#entriesPreview :checked").count(), 1);
    assert.equal(await p.locator("#entriesPreview :disabled").count(), 1);
    assert.equal(await p.evaluate(() => data.drafts.length), 1);
    assert.ok((await p.textContent("#importErrors")).includes("broken.json"));
    await snap("import");
    await p.setViewportSize({ width: 375, height: 750 });
    assert.ok(await p.evaluate(() => dlg.scrollWidth <= dlg.clientWidth + 1));
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.click("#clearImport");
    assert.ok(await p.isDisabled("#applyImport"));
    await p.click("#uniqueOnly");
    await p.click("#applyImport");
    await p.waitForFunction(() =>
      document.querySelector("#editor textarea").value.includes("2026-01-18"),
    );
    assert.equal(await p.isChecked("#editor [name=skip]"), true);
    await p.click("#editor .primary");
    await p.click("#review .primary");
    await p.waitForFunction(
      () => data.rows[0]?.excluded && data.rows[0].date === "2026-01-18",
    );
    assert.deepEqual(
      await p.evaluate(() => [data.rows.length, data.drafts[0].body]),
      [1, "虚构的原稿"],
    );
    const requests = [];
    await p.route(origin + "analyze", (r) =>
      r.fulfill({ json: { matches: [] } }),
    );
    await p.route(origin + "conversation", (r) => {
      requests.push(r.request().postDataJSON());
      return r.fulfill({ body: "虚构答复 [1]", contentType: "text/plain" });
    });
    await p.evaluate(() => {
      data.rows.push(
        {
          id: "old",
          date: "2026-01-01",
          text: "旧日散步",
          tags: [["散步", 4]],
        },
        {
          id: "new",
          date: "2026-02-18",
          text: "今天散步",
          tags: [["散步", 4]],
          pinned: true,
        },
      );
      ai = true;
      initPeriod();
      build();
      ask();
    });
    await p.selectOption("#scopeChat", "all");
    assert.equal(await p.textContent("#scopeCount"), "2");
    const send = async (n) => {
      await p.fill(".talk textarea", "散步");
      await p.click(".talk .primary");
      await p.waitForFunction(
        (count) => document.querySelectorAll("[data-turn]").length === count,
        n,
      );
    };
    await send(1);
    assert.equal(requests[0].rows.length, 2);
    await send(2);
    assert.equal(requests[1].previous.length, 1);
    await p.selectOption("#scopeChat", "7");
    assert.equal(await p.textContent("#scopeCount"), "1");
    await send(3);
    assert.deepEqual(requests[2].previous, []);
    assert.deepEqual(
      requests[2].rows.map((x) => x.text),
      ["今天散步"],
    );
    await snap("scope");
    await p.evaluate(() => {
      ai = false;
      dlg.close();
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
      if (["assets/inter.woff2", "assets/instrument-serif.woff2"].includes(f))
        return r.fulfill({ path: path.resolve(f) });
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
