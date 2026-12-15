import { execFile } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
process.env.MINDGRAPH_CONTAINER = "0";
process.env.MINDGRAPH_PORT = process.argv.includes("--check") ? "5194" : "5187";
const url = "http://127.0.0.1:" + process.env.MINDGRAPH_PORT + "/";
async function ready() {
  try {
    const res = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(1000),
    });
    return res.ok && (await res.text()).includes("<title>MindGraph");
  } catch {
    return false;
  }
}
if (parseInt(process.versions.node, 10) < 22) {
  console.error("Install Node.js 22 or newer from https://nodejs.org/");
  process.exit(1);
}
if (!(await ready())) {
  console.log("Starting MindGraph. Keep this window open while using the app.");
  await import("./server.mjs");
  for (let i = 0; i < 30 && !(await ready()); i++) await delay(100);
  if (!(await ready())) throw Error("Could not start MindGraph on port 5187.");
} else {
  const loaded = await (await fetch(url, { redirect: "error" })).text();
  if (!loaded.includes("journey.js") || !loaded.includes("cosmos.js")) {
    console.error(
      "An older MindGraph is running. Save your journal and stop that server before launching this copy.",
    );
    process.exit(1);
  }
  console.log("MindGraph is already running.");
}
console.log("Open " + url);
if (!process.argv.includes("--check")) {
  const open =
    process.platform === "win32"
      ? "explorer.exe"
      : process.platform === "darwin"
        ? "open"
        : "xdg-open";
  execFile(open, [url], { windowsHide: true }, () => {});
}
