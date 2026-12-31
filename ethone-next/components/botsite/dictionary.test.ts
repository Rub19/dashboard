/** @jest-environment node */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "@jest/globals";
import dictionary from "./dictionary.json";
import { NEWS } from "./releases";

const DICT = dictionary as Record<string, Record<string, string>>;
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : /\.tsx?$/.test(f.name) && !f.name.includes(".test.") ? [join(dir, f.name)] : []));

function keys(): Set<string> {
  const out = new Set(NEWS.flatMap((n) => [n.title, ...n.items]));
  for (const file of files(__dirname)) {
    const code = readFileSync(file, "utf8");
    for (const m of code.matchAll(/\bt\(\s*("(?:[^"\\]|\\.)*")/g)) out.add(JSON.parse(m[1]));
    for (const m of code.matchAll(/ \? ("(?:[^"\\]|\\.)*") : ("(?:[^"\\]|\\.)*")\)/g)) if (/\bt\(/.test(code)) for (const s of [m[1], m[2]]) if (/[A-ZÀ-Ý]/.test(s[1])) out.add(JSON.parse(s));
    for (const block of code.matchAll(/const (?:NAV|KIND|REASON|LINES)\b[^=]*= ([\s\S]*?);\r?\n/g)) for (const m of block[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)) if (!m[1].startsWith("/")) out.add(m[1]);
  }
  return out;
}

it("traduit chaque texte en trois langues et garde les variables", () => {
  const wanted = keys();
  const vars = (s: string) => (s.match(/\{[\w.]+\}/g) ?? []).sort().join();
  const missing = [...wanted].filter((k) => !["en", "es", "de"].every((l) => DICT[k]?.[l] && vars(DICT[k][l]) === vars(k)));
  expect(missing).toEqual([]);
  expect(Object.keys(DICT).filter((k) => !wanted.has(k))).toEqual([]);
});
