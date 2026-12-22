import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..', '..');
const skip = new Set(['node_modules', '.git', 'dist', 'coverage', '.astro']);

function walk(dir: string, out: string[]): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const full = join(dir, entry.name);
    out.push(relative(root, full));
    if (entry.isDirectory()) walk(full, out);
  }
  return out;
}

describe('repository file names', () => {
  // Mac and Windows treat names that differ only in letter case as the same file.
  it('has no two paths that differ only by letter case', () => {
    const seen = new Map<string, string>();
    const clashes: string[] = [];
    for (const path of walk(root, [])) {
      const key = path.toLowerCase();
      const other = seen.get(key);
      if (other !== undefined) clashes.push(`${other} <> ${path}`);
      else seen.set(key, path);
    }
    expect(clashes).toEqual([]);
  });
});
