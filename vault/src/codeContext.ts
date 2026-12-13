import { realpath, lstat, open } from 'node:fs/promises';
import { resolve, posix, sep } from 'node:path';
import { git } from './git.js';
import { sourceFile } from './history.js';
import type { CodeContext } from './signals.js';

const declaration =
  /^\s*(?:(?:export|default|public|protected|private|static|async|override)\s+)*(?:(?:function|class|def|fn|func)\s+([\w$]+)|([\w$]+)\s*\([^)]*\)\s*(?::[^{}]+)?\s*\{)/;
const arrow = /^\s*(?:export\s+)?(?:const|let)\s+([\w$]+)\s*=\s*(?:async\s+)?(?:function\b|(?:\([^)]*\)|[\w$]+)\s*=>)/;
const valid = (file: string) => sourceFile(file) && !file.includes(':') && posix.normalize(file) === file;

async function local(root: string, file: string) {
  if (!valid(file)) return;
  const abs = resolve(root, file);
  if (!abs.startsWith(root + sep)) return;
  try {
    const st = await lstat(abs);
    if (!st.isFile() || st.size > 96 * 1024 || (await realpath(abs)) !== abs) return;
    const handle = await open(abs, 'r');
    try {
      const buf = Buffer.alloc(st.size);
      const { bytesRead } = await handle.read(buf, 0, buf.length, 0);
      return buf.toString('utf8', 0, bytesRead);
    } finally {
      await handle.close();
    }
  } catch {
    return;
  }
}

// Only paths explicitly provided by the caller seed traversal. No repository-wide scan.
export async function codeContext(dir: string, files: string[], review: boolean): Promise<CodeContext> {
  const ctx: CodeContext = { symbols: [], imports: new Map() };
  const root = await realpath(dir).catch(() => null);
  if (!root) return ctx;
  const seeds = [...new Set(files.map((f) => f.replace(/^\.\//, '')).filter(valid))].slice(0, 8);
  const queue = seeds.map((file) => [file]);
  const seen = new Set(seeds);
  let budget = 48;
  for (let i = 0; i < queue.length && i < 16; i++) {
    const chain = queue[i]!;
    const file = chain.at(-1)!;
    if (chain.length >= 3) continue;
    const text = await local(root, file);
    if (text === undefined) continue;
    if (review && chain.length === 1) {
      const diff = await git(
        ['--literal-pathspecs', 'diff', '--no-ext-diff', '--no-textconv', '--no-color', '-U0', 'HEAD', '--', file],
        root,
        { localOnly: true, timeout: 800 },
      );
      if (diff.ok) {
        const lines = text.split('\n');
        for (const h of diff.stdout.matchAll(/^@@ -[\d,]+ \+(\d+)(?:,(\d+))? @@/gm)) {
          if (ctx.symbols.length >= 12) break;
          const start = Math.max(0, Number(h[1]) - 1);
          for (let j = start; j >= Math.max(0, start - 50); j--) {
            const line = lines[j] ?? '';
            const match = declaration.exec(line) ?? arrow.exec(line);
            const symbol = match?.[1] ?? match?.[2];
            if (!symbol || /^(?:if|while|switch|catch|for|return)$/.test(symbol)) continue;
            if (!ctx.symbols.includes(symbol)) ctx.symbols.push(symbol);
            break;
          }
        }
      }
    }
    if (!/[.][cm]?[jt]sx?$/.test(file)) continue;
    for (const m of text.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*)['"](\.{1,2}\/[^'"\s]+)['"]/g)) {
      if (budget <= 0 || queue.length >= 16) break;
      if (m[1]!.length > 220) continue;
      const base = posix.join(posix.dirname(file), m[1]!);
      const candidates =
        posix.extname(base) && sourceFile(base)
          ? [base, ...(/\.js$/.test(base) ? [base.slice(0, -3) + '.ts'] : [])]
          : ['.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.js'].map((ext) => base + ext);
      for (const next of candidates) {
        if (!valid(next) || budget-- <= 0) continue;
        if (seen.has(next)) break;
        const abs = resolve(root, next);
        if ((await realpath(abs).catch(() => null)) !== abs || !(await lstat(abs).catch(() => null))?.isFile()) continue;
        seen.add(next);
        const route = [...chain, next];
        ctx.imports.set(next, route);
        queue.push(route);
        break;
      }
    }
  }
  return ctx;
}
