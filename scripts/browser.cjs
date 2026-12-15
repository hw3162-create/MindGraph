// Isolated contexts and synthetic data only. Never attach to a user profile.
const assert = require("node:assert/strict"),
  pw = require("playwright-core");
const origin =
  "http://127.0.0.1:" + Number(process.env.MINDGRAPH_PORT || 5187) + "/";
async function run(name) {
  const b = await pw[name].launch(
    process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {},
  );
  try {
    const p = await b.newPage({
      reducedMotion: "reduce",
      viewport: { width: 1280, height: 800 },
    });
    const errors = [],
      external = [];
    p.setDefaultTimeout(15000);
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.on("dialog", (d) => d.accept());
    p.on("request", (r) => {
      if (
        r.method() === "POST" ||
        (/^https?:/.test(r.url()) && !r.url().startsWith(origin))
      )
        external.push(r.url());
    });
    await p.goto(origin);
    await p.click("#network");
    const tab = p.locator('#map [tabindex="0"]');
    await tab.focus();
    const first = await tab.getAttribute("data-index");
    await p.keyboard.press("ArrowRight");
    assert.notEqual(await tab.getAttribute("data-index"), first);
    await p.keyboard.press("Enter");
    assert.equal(await tab.getAttribute("aria-pressed"), "true");
    await p.evaluate(() => ask());
    await p.fill(".talk textarea", "我想 伤害 自己");
    await p.click(".talk .primary");
    await p.waitForFunction(() =>
      document.querySelector("#live").textContent.includes("紧急"),
    );
    await p.keyboard.press("Escape");
    await p.evaluate(() => {
      startSpace("mine");
      compose();
    });
    await p.fill("[name=draftName]", "散步");
    await p.fill("#editor textarea", "我在公园散步。");
    await p.click("#addDraft");
    await p.fill("[name=draftName]", "考试");
    await p.fill("#editor textarea", "考试前很紧张。");
    await p.keyboard.press("Escape");
    await p.waitForFunction(
      () => JSON.parse(localStorage.mgMine || "{}").drafts?.length === 2,
    );
    await p.reload();
    await p.evaluate(() => compose());
    await p.selectOption("#drafts", "1");
    assert.equal(await p.inputValue("#editor textarea"), "我在公园散步。");
    await p.click("#editor .primary");
    await p.evaluate(() => {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === "mgMine") {
          Storage.prototype.setItem = write;
          throw new DOMException("full", "QuotaExceededError");
        }
        return write.call(this, k, v);
      };
    });
    await p.click("#review .primary");
    await p.waitForFunction(() =>
      document.querySelector("#review p")?.textContent.includes("重试"),
    );
    assert.deepEqual(
      await p.evaluate(() => [
        data.rows.length,
        data.drafts.length,
        JSON.parse(localStorage.mgMine).rows.length,
      ]),
      [0, 2, 0],
    );
    await p.click("#review .primary");
    await p.waitForFunction(
      () => !dlg.open && data.drafts.length === 1 && data.rows.length === 1,
    );
    const pass = "synthetic-only-pass";
    await p.evaluate(() => passwordPanel("store"));
    await p.fill("[autocomplete=new-password]:first-of-type", pass);
    await p.fill("[autocomplete=new-password]:nth-of-type(2)", pass);
    await p.click("form .primary");
    await p.waitForFunction(
      () => !dlg.open && JSON.parse(localStorage.mgMine).encrypted === 2,
    );
    await p.evaluate(() => compose());
    await p.click("#editor .primary");
    await p.waitForSelector("#review");
    await p.evaluate(async () => {
      await pending;
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === "mgMine") {
          Storage.prototype.setItem = write;
          throw new DOMException("full", "QuotaExceededError");
        }
        return write.call(this, k, v);
      };
    });
    await p.click("#review .primary");
    await p.waitForFunction(() =>
      document.querySelector("#review p")?.textContent.includes("重试"),
    );
    assert.deepEqual(
      await p.evaluate(() => [data.rows.length, data.drafts.length]),
      [1, 1],
    );
    const encrypted = await p.evaluate(() => localStorage.mgMine);
    assert.ok(!encrypted.includes("散步"));
    await p.reload();
    await p.fill("[autocomplete=current-password]", pass);
    await p.click("form .primary");
    await p.waitForFunction(() => !dlg.open && data.drafts[0].name === "考试");
    await p.evaluate(() => {
      startSpace("temporary");
      restorePanel();
    });
    await p.setInputFiles("form input[type=file]", {
      name: "synthetic.json",
      mimeType: "application/json",
      buffer: Buffer.from(encrypted),
    });
    await p.fill("form input[type=password]", pass);
    await p.click("form button");
    await p.waitForSelector("#preview button");
    await p.fill("form input[type=password]", "different");
    assert.equal(await p.locator("#preview button").count(), 0);
    await p.fill("form input[type=password]", pass);
    await p.click("form button");
    await p.waitForSelector("#preview button");
    await p.setInputFiles("form input[type=file]", {
      name: "reselected.json",
      mimeType: "application/json",
      buffer: Buffer.from(encrypted),
    });
    assert.equal(await p.locator("#preview button").count(), 0);
    await p.click("form button");
    await p.click("#preview button");
    await p.waitForFunction(
      () =>
        !dlg.open &&
        data.rows[0]?.text === "我在公园散步。" &&
        data.drafts.length === 1,
    );
    await p.evaluate(() => startSpace("temporary"));
    assert.equal(await p.evaluate(() => data.rows.length), 1);
    assert.equal(await p.evaluate(() => localStorage.mgMine), encrypted);
    await p.evaluate(() => {
      startSpace("mine");
    });
    await p.fill("[autocomplete=current-password]", pass);
    await p.click("form .primary");
    await p.waitForFunction(() => !dlg.open && session !== null);
    // Deterministically simulate quota exhaustion without filling the disk.
    await p.evaluate(async () => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === "mgMine")
          throw new DOMException("full", "QuotaExceededError");
        return set.call(this, k, v);
      };
      data.drafts[0].body = "未保存的虚构草稿";
      commitData();
      await pending;
      lock();
    });
    await p.waitForSelector("#rescue");
    assert.equal(await p.evaluate(() => localStorage.mgMine), encrypted);
    await p.fill("dialog:last-of-type [autocomplete=current-password]", pass);
    await p.click("dialog:last-of-type form button:first-of-type");
    await p.waitForFunction(
      () =>
        !locked && writeFailed && data.drafts[0].body === "未保存的虚构草稿",
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    console.log(
      name,
      "keyboard + multiple drafts + encrypted recovery + quota protection passed",
    );
  } finally {
    await b.close();
  }
}
(async () => {
  for (const name of process.argv.slice(2)) await run(name);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
