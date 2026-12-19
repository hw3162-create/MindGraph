import { createInterface } from "node:readline";
import { openStore } from "./store.mjs";
const store = openStore(process.env.MINDGRAPH_DATA);
process.env.MINDGRAPH_CONTAINER = "0";
await import("./server.mjs");
const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
input.on("line", (line) => {
  try {
    const [op, key, body] = line.split(":");
    if (op === "read")
      console.log("data:" + Buffer.from(store.read(key)).toString("base64"));
    else if (op === "write" || op === "erase")
      console.log(
        store.write(
          key,
          Buffer.from(body, "base64").toString("utf8"),
          op === "erase",
        ),
      );
    else throw Error();
  } catch {
    console.log("error");
  }
});
input.on("close", () => {
  store.close();
  process.exit(0);
});
