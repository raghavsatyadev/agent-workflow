// Picks the better tool for a code search, for the tool-guard hook:
//   jgl  (search by meaning, local model) for free text: several plain words
//   rg   for anything else: exact strings, symbols, error messages, regexes. No steering.
import { backend, canAnswer } from "./lm-client.mjs";

const KEYWORD = /^(class|interface|object|enum|struct|trait|fun|func|fn|def|function|val|var|const|let|type)\s+/;
const NAME = /^[A-Za-z_$][\w$]*$/;
// A word that is clearly an identifier: has an inner capital, an underscore, or starts upper then lower.
const IDENT = (w) => NAME.test(w) && (/[a-z][A-Z]/.test(w) || /[A-Za-z]_[A-Za-z]/.test(w) || /^[A-Z][a-z]/.test(w));

// "name" | "meaning" | "exact"
export function classify(pattern) {
  let p = String(pattern ?? "").trim();
  if (!p) return { kind: "exact", names: [] };
  p = p.replace(/^\\b|\\b$/g, "").replace(/^\(|\)$/g, "");
  const kw = KEYWORD.exec(p);
  if (kw) {
    const n = p.slice(kw[0].length).replace(/\\b|\\s\*|[(\\].*$/g, "").trim();
    if (NAME.test(n)) return { kind: "name", names: [n] };
  }
  const parts = p.split(/\\?\|/).map((x) => x.trim().replace(/^\\b|\\b$/g, ""));
  if (parts.length && parts.every(NAME.test.bind(NAME)) && parts.some(IDENT)) return { kind: "name", names: parts };
  const words = p.split(/\s+/);
  if (words.length >= 3 && words.every((w) => /^[A-Za-z][a-z'-]*[,.?]?$/.test(w))) return { kind: "meaning", names: [] };
  return { kind: "exact", names: [] };
}

// jgl can judge snippets: the main backend is Jev with a key, or the local model is up.
export const localUp = () => canAnswer({ jev: backend() === "jev" });

// { tool: "jgl", text } with the command to run instead, or null when rg is the right tool
// (or the local model cannot run here).
export async function pick(pattern) {
  const c = classify(pattern);
  if (c.kind === "meaning" && (await localUp()))
    return { tool: "jgl", text: `\`~/.local-model/jgl --files "${String(pattern).trim()}"\` (search by meaning, local model)` };
  return null;
}
