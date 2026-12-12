import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const host = "127.0.0.1:5187";
createServer(async (req, res) => {
  const end = (code, body = "") => {
    res.writeHead(code);
    res.end(body);
  };
  if (req.headers.host !== host) return end(403);
  try {
    if (
      req.method === "GET" &&
      ["/", "/index.html", "/app.js"].includes(req.url)
    ) {
      res.setHeader(
        "Content-Type",
        req.url.endsWith(".js")
          ? "text/javascript; charset=utf-8"
          : "text/html; charset=utf-8",
      );
      return end(
        200,
        await readFile(
          new URL(
            req.url === "/app.js" ? "app.js" : "index.html",
            import.meta.url,
          ),
        ),
      );
    }
    if (
      req.method !== "POST" ||
      req.url !== "/analyze" ||
      req.headers.origin !== "http://" + host ||
      req.headers["content-type"] !== "application/json"
    )
      return end(403);
    let raw = "";
    req.setEncoding("utf8");
    for await (const part of req) {
      raw += part;
      if (raw.length > 40000) return end(413);
    }
    const input = JSON.parse(raw);
    const system = input.rows
      ? '根据给出的日记回答问题，用日期注明出处。不要推测诊断，证据不足请直说。仅输出 JSON {"answer":"中文回答"}'
      : '从日记提取最多8个有原文依据的短语。0情绪 1事件 2想法 3需求 4行为。仅输出 JSON，示例 {"tags":[["焦虑",0],["散步",4]]}。';
    const response = await fetch("http://127.0.0.1:11434/api/chat", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(180000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "qwen3.5:9b",
        stream: false,
        think: false,
        format: "json",
        messages: [
          { role: "system", content: system },
          { role: "user", content: raw },
        ],
      }),
    });
    const result = JSON.parse((await response.json()).message.content);
    if (input.rows && typeof result.answer !== "string") throw Error();
    res.setHeader("Content-Type", "application/json");
    end(200, JSON.stringify(result));
  } catch {
    end(502);
  }
}).listen(5187, "127.0.0.1", () => console.log("http://" + host));

