import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const candidates = ["src", "test", "examples", "scripts", ".github/workflows", "package.json", "package-lock.json", "tsconfig.json"];
const failures = [];

function visit(path) {
  let info;
  try { info = statSync(path); } catch { return; }
  if (info.isDirectory()) {
    for (const name of readdirSync(path)) visit(join(path, name));
    return;
  }
  if (!/\.(ts|mjs|json|yml|yaml)$/.test(path)) return;
  const content = readFileSync(path, "utf8");
  if (!content.endsWith("\n")) failures.push(path + ": missing final newline");
  if (/\r/.test(content)) failures.push(path + ": use LF line endings");
  for (const [index, line] of content.split("\n").entries()) {
    if (/[ \t]$/.test(line)) failures.push(path + ":" + (index + 1) + ": trailing whitespace");
  }
}
for (const path of candidates) visit(path);
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log("Source whitespace checks passed.");
}
