const { spawn, execFileSync } = require("node:child_process"),
  assert = require("node:assert/strict"),
  path = require("node:path"),
  fs = require("node:fs");
const win = process.platform === "win32",
  cwd = path.resolve(process.argv[2] || "dist", "MindGraph");
const runtime = path.join(cwd, "runtime", win ? "node.exe" : "node");
process.env.MINDGRAPH_PORT = "5194";
const child = spawn(runtime, ["start-desktop.mjs", "--check"], {
  cwd,
  stdio: ["ignore", "pipe", "inherit"],
});
const timeout = setTimeout(() => {
  child.kill();
  process.exitCode = 1;
}, 20000);
let log = "";
child.stdout.on("data", (buf) => {
  log += buf;
  if (!log.includes("Open http://")) return;
  try {
    assert.ok(log.includes("Starting MindGraph"));
    execFileSync(runtime, ["scripts/smoke.cjs"], {
      stdio: "inherit",
      timeout: 10000,
    });
    if (win) assert.ok(fs.statSync(path.join(cwd, "MindGraph.exe")).size > 0);
    console.log("Bundled runtime OK");
  } finally {
    clearTimeout(timeout);
    child.kill();
  }
});
child.on("exit", () => {
  clearTimeout(timeout);
  if (!log.includes("Open http://")) process.exitCode = 1;
});
