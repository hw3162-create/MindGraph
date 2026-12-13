const fs = require("node:fs"),
  path = require("node:path"),
  cp = require("node:child_process");
for (const root of [".", "scripts", "demo"])
  for (const file of fs.readdirSync(root)) {
    const p = path.join(root, file);
    if (/\.[cm]?js$/.test(file))
      cp.execFileSync(process.execPath, ["--check", p]);
  }
for (const dir of [".", "docs"])
  for (const file of fs.readdirSync(dir).filter((x) => x.endsWith(".md"))) {
    const content = fs.readFileSync(path.join(dir, file), "utf8");
    for (const [, url] of content.matchAll(/\]\(([^\s)]+)\)/g)) {
      if (/^(?:https?:|#)/.test(url)) continue;
      if (!fs.existsSync(path.join(dir, url.split("#")[0])))
        throw Error("Missing: " + url);
    }
  }
console.log("Syntax and local Markdown links OK");
