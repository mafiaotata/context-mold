/**
 * Tiny helpers for composing markdown templates without a template engine.
 * Keep this file dependency-free; templates import from here only.
 */

/** Format the current date as ISO `YYYY-MM-DD`. */
export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Render a markdown bullet list from a string array. Empty input → "_(none)_". */
export function bulletList(items: readonly string[], indent = ""): string {
  if (items.length === 0) return `${indent}_(none)_`;
  return items.map((i) => `${indent}- ${i}`).join("\n");
}

/**
 * Conditionally render a block of text. Returns the empty string when the
 * condition is false, so the surrounding template literal collapses cleanly.
 */
export function when(condition: boolean, body: string): string {
  return condition ? body : "";
}

/**
 * Render a section heading + body, but skip the section entirely when the
 * body is empty/whitespace. Used so generated docs don't end up with empty
 * "## Foo" headers followed by nothing.
 */
export function section(heading: string, body: string): string {
  const trimmed = body.trim();
  if (!trimmed) return "";
  return `## ${heading}\n\n${trimmed}\n`;
}
