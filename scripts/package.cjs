// Build in a new folder. Only explicitly listed runtime files are distributed.
const fs = require("node:fs"),
  path = require("node:path"),
  { execFileSync } = require("node:child_process");
const win = process.platform === "win32",
  mac = process.platform === "darwin";
const dir = path.resolve(process.argv[2] || "dist"),
  dest = path.join(dir, "MindGraph");
if (fs.existsSync(dest)) throw Error("Choose a clean output folder");
const exe = win ? "node.exe" : "node",
  node = process.execPath;
const license =
  process.env.NODE_LICENSE_FILE ||
  [
    path.join(path.dirname(node), "LICENSE"),
    path.resolve(path.dirname(node), "../LICENSE"),
  ].find((p) => fs.existsSync(p));
if (
  !license ||
  !fs.readFileSync(license, "utf8").includes("Node.js is licensed")
)
  throw Error("Provide the matching Node.js LICENSE via NODE_LICENSE_FILE");
fs.mkdirSync(path.join(dest, "assets"), { recursive: true });
fs.mkdirSync(path.join(dest, "runtime"));
const files = [
  "index.html",
  "assets/logo.svg",
  "assets/instrument-serif.woff2",
  "assets/inter.woff2",
  "assets/Instrument-OFL.txt",
  "assets/Inter-OFL.txt",
  "theme.css",
  "studio.css",
  "server.mjs",
  ...(win ? ["desktop-host.mjs", "store.mjs"] : []),
  "start-desktop.mjs",
  "LICENSE",
  "README.md",
  "README.zh-CN.md",
  "PRIVACY.md",
  "SECURITY.md",
  win ? "Start-MindGraph.cmd" : "Start.command",
  ...Array.from(
    fs
      .readFileSync("index.html", "utf8")
      .matchAll(/<script src="([a-z]+\.js)"/g),
    (m) => m[1],
  ),
];
for (const f of files) fs.copyFileSync(f, path.join(dest, f));
fs.copyFileSync(node, path.join(dest, "runtime", exe));
fs.copyFileSync(license, path.join(dest, "runtime", "LICENSE"));
fs.writeFileSync(
  path.join(dest, "SOURCE.txt"),
  "MindGraph GPL-3.0-only\nhttps://github.com/hw3162-create/MindGraph/tree/" +
    (process.env.GITHUB_SHA ||
      execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim()) +
    "\nNode.js " +
    process.version +
    "\nhttps://github.com/nodejs/node/tree/" +
    process.version +
    "\n",
);
if (win) {
  if (process.arch !== "x64") throw Error("Windows builds require x64 Node");
  execFileSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      path.resolve("scripts/webview.ps1"),
      "-Dest",
      dest,
      "-Version",
      require("../package.json").version,
    ],
    { stdio: "inherit" },
  );
} else {
  fs.chmodSync(path.join(dest, "runtime/node"), 0o755);
  fs.chmodSync(path.join(dest, "Start.command"), 0o755);
  if (mac) {
    const contents = path.join(dest, "MindGraph.app", "Contents");
    fs.mkdirSync(path.join(contents, "MacOS"), { recursive: true });
    fs.writeFileSync(
      path.join(contents, "Info.plist"),
      '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>CFBundleExecutable</key><string>MindGraph</string><key>CFBundleIdentifier</key><string>local.mindgraph.launcher</string><key>CFBundleName</key><string>MindGraph</string><key>CFBundlePackageType</key><string>APPL</string></dict></plist>',
    );
    fs.writeFileSync(
      path.join(contents, "MacOS/MindGraph"),
      '#!/bin/sh\nexec open "$(dirname "$0")/../../../Start.command"\n',
      { mode: 0o755 },
    );
  }
}
execFileSync(path.join(dest, "runtime", exe), ["--check", "server.mjs"], {
  cwd: dest,
});
console.log(
  "Packaged",
  process.platform,
  process.arch,
  files.length,
  "application files",
);
