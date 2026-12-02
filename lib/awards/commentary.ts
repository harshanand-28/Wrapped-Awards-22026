/**
 * Variable-driven commentary from locally maintained templates.
 * A template is only eligible if EVERY placeholder it uses has a value, so the
 * output can never claim something the data does not support. Choice among
 * eligible templates is deterministic (hash), not random.
 */

const PLACEHOLDER = /\{(\w+)\}/g;

export function placeholders(template: string): string[] {
  return [...template.matchAll(PLACEHOLDER)].map((m) => m[1]);
}

export function canRender(template: string, vars: Record<string, string | undefined>): boolean {
  return placeholders(template).every((p) => typeof vars[p] === "string" && vars[p]!.length > 0);
}

export function render(template: string, vars: Record<string, string | undefined>): string {
  return template.replace(PLACEHOLDER, (_, k: string) => vars[k] ?? "");
}

/** FNV-1a 32-bit — stable across runtimes. */
export function stableHash(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function pickCommentary(templates: string[], vars: Record<string, string | undefined>, seed: string): string {
  const usable = templates.filter((t) => canRender(t, vars));
  if (!usable.length) return vars.name ? `Congratulations, ${vars.name}.` : "Congratulations.";
  return render(usable[stableHash(seed) % usable.length], vars);
}
