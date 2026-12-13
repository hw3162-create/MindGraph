const assert = require("node:assert/strict");
const origin = "http://127.0.0.1:" + Number(process.env.MINDGRAPH_PORT || 5187);
(async () => {
  const home = await fetch(origin);
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.match(html, /MindGraph/);
  const resources = [
    ...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|svg))"/g),
  ];
  assert.ok(resources.length >= 10);
  for (const [, p] of resources) {
    const res = await fetch(new URL(p, origin));
    assert.equal(res.status, 200, p);
    assert.ok((await res.text()).length > 30, p);
  }
  assert.equal((await fetch(origin + "/server.mjs")).status, 403);
  for (const texts of [[], ["q"], ["q", 5], Array(62).fill("q")]) {
    const r = await fetch(origin + "/vectors", {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({ texts }),
    });
    assert.equal(r.status, 400);
  }
  assert.equal(
    (await fetch(origin + "/analyze", { method: "POST" })).status,
    403,
  );
  console.log("Offline smoke OK", resources.length, "resources");
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
