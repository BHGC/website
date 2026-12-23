import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/** Write <dir>/sw.js with the list of all built files and a content hash */
export function writeServiceWorker(dir, template = "lib/service-worker.js") {
  const files = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name !== "sw.js")
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"))
    .sort();
  const source = readFileSync(template, "utf8");
  const hash = createHash("sha256").update(source);
  for (const file of files) hash.update(file).update(readFileSync(path.join(dir, file)));
  writeFileSync(path.join(dir, "sw.js"), source
    .replace('"__VERSION__"', JSON.stringify(hash.digest("hex").slice(0, 16)))
    .replace("__FILES__", JSON.stringify(files, null, 1)));
}
