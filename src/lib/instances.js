import instances from "../data/instances.json";

const MOST = 6;

/**
 * Servers to offer for what has been typed, most popular first. `@you@exa` offers `@you@example.com`
 * style completions of the part after the second `@`; a bare `exa` offers the servers themselves.
 */
export function suggest(value, limit = MOST) {
  const text = String(value ?? "").trim();
  if (!text || /[\s/:]/u.test(text)) return [];
  const at = text.lastIndexOf("@");
  // `@name` is a username still being typed: no server yet.
  if (at === 0) return [];
  const lead = at > 0 ? text.slice(0, at + 1) : "";
  const typed = text.slice(at + 1);
  const wanted = typed.toLowerCase();
  const starts = instances.filter((name) => name.startsWith(wanted));
  const inside = instances.filter((name) => !name.startsWith(wanted) && name.includes(wanted));
  return [...starts, ...inside]
    .filter((name) => name !== wanted)
    .slice(0, limit)
    .map((name) => `${lead}${name}`);
}
