// In-process retrieval features. Raw diagnostics and note bodies never enter brief output.
import type { IndexedNote } from './index.js';

const concepts = [
  ['tenant', /^(tenant|organization|organisation|workspace|company|организац|компани|тенант)/],
  ['isolation', /^(isolation|leakage|cross-tenant|чуж|утеч|изоляци)/],
  ['cache', /^(cach(e|ing)|кеш|кэш)/],
  ['stale', /^(stale|outdated|устарев|несвеж)/],
  ['duplication', /^(duplicat|twice|дубл|дважд|повторн)/],
  ['timeout', /^(timeout|тайм(?:аут|оут)|завис)/],
  ['notification', /^(notification|уведомлен)/],
  ['email', /^(email|mail|письм|почт)/],
  ['queue', /^(queue|очеред)/],
  ['timezone', /^(timezone|часов.*пояс)/],
  ['search', /^(search|поиск)/],
  ['booking', /^(reservation|booking|бронирован|брон[ьи])/],
  ['flight', /^(flight|рейс|перел[её]т)/],
  ['pagination', /^(pagination|пагинаци)/],
  ['concurrency', /^(concurrent|race|гонк|параллельн)/],
  ['upload', /^(upload|загрузк)/],
  ['image', /^(image|photo|фото|изображен)/],
] as const;

export function meanings(value: string) {
  const found = new Set<string>();
  const words =
    value
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .toLowerCase()
      .match(/[\p{L}]+/gu) ?? [];
  for (const word of words) for (const [key, re] of concepts) if (re.test(word)) found.add(key);
  if (/cross[- ]tenant/i.test(value)) found.add('isolation');
  if (/часов\p{L}* пояс|time zone/iu.test(value)) found.add('timezone');
  return found;
}

const generic = new Set([
  'constructor',
  'anonymous',
  'processTicksAndRejections',
  'Module',
  'Promise',
  'Object',
  'main',
  'async',
  'function',
  'handler',
  'default',
  'index',
  'Error',
]);
export function identifiers(value: string) {
  return new Set((value.match(/[A-Za-z_$][\w$]{3,79}/g) ?? []).filter((x) => !generic.has(x)).map((x) => x.toLowerCase()));
}

function fingerprint(value: string) {
  const codes = new Set(
    value.match(/\b(?:E[A-Z_]{4,}|[A-Z]{2,}_ERR(?:OR)?_[A-Z_]+|[A-Z][a-zA-Z]+(?:Error|Exception))\b/g) ?? [],
  );
  const frames = new Set<string>();
  for (const m of value.matchAll(/(?:\bat\s+(?:async\s+)?|\bin\s+)([\w$.]+)\s*\(/g)) {
    const frame = m[1]!;
    if (frame.length >= 5 && !generic.has(frame) && !frame.startsWith('node.')) frames.add(frame.toLowerCase());
  }
  const messages = new Set<string>();
  for (const line of value.split('\n')) {
    const match = /\b(?:[\w.]{1,100}Error|[\w.]{1,100}Exception|Error):\s*(.+)/.exec(line);
    if (!match) continue;
    const words = match[1]!
      .slice(0, 500)
      .split(/\s+at\s+/)[0]!
      .toLowerCase()
      .replace(/\b[\da-f]{8,}(?:-[\da-f]+)*\b|\b\d+\b|\S*[\\/]\S*/g, ' ')
      .match(/[a-zа-яё]{3,}/g);
    if (words && words.length >= 3) messages.add(words.slice(0, 10).join(' '));
  }
  return { codes, frames, messages };
}
const overlap = (a: Set<string>, b: Set<string>) => [...a].filter((x) => b.has(x)).length;
export interface CodeContext {
  symbols: string[];
  imports: Map<string, string[]>;
}
export function requestSignals(task: string, code?: CodeContext) {
  const fp = fingerprint(task);
  return {
    fp,
    diagnostic: !!(fp.codes.size || fp.frames.size || fp.messages.size),
    concepts: meanings(task),
    symbols: identifiers(code?.symbols.join(' ') ?? ''),
    imports: code?.imports,
  };
}
type Query = ReturnType<typeof requestSignals>;

export function noteSignals(note: IndexedNote, core: string) {
  let concepts: Set<string> | undefined;
  const ruled =
    note.type === 'trail' ? /^## Ruled out[ \t]*\r?\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(note.body)?.[1] : undefined;
  const excluded = ruled ? new Set(ruled.toLowerCase().match(/[\p{L}\p{N}_]{4,80}/gu) ?? []) : undefined;
  for (const word of [
    'with',
    'from',
    'have',
    'that',
    'this',
    'does',
    'when',
    'were',
    'still',
    'after',
    'before',
    'only',
    'into',
    'been',
    'using',
    'also',
    'under',
    'после',
    'когда',
    'были',
    'только',
    'было',
    'если',
    'этот',
  ])
    excluded?.delete(word);
  let diagnostic: ReturnType<typeof fingerprint> | undefined;
  let symbols: Set<string> | undefined;
  return (query: Query, words: Set<string>) => {
    const reasons: string[] = [];
    let score = 0;
    const semantic = query.concepts.size >= 2 ? overlap(query.concepts, (concepts ??= meanings(core))) : 0;
    if (semantic >= 2) {
      reasons.push('concepts');
      score += Math.min(semantic, 4) * 2;
    }
    if (query.diagnostic) {
      diagnostic ??= fingerprint(core + '\n' + note.body);
      const frames = overlap(query.fp.frames, diagnostic.frames);
      const code = overlap(query.fp.codes, diagnostic.codes);
      const message = overlap(query.fp.messages, diagnostic.messages);
      if ((code && (frames || message)) || frames >= 2 || (message && frames)) {
        reasons.push('diagnostic');
        score += 20 + Math.min(frames, 3) * 2;
      }
    }
    if (query.symbols.size) {
      symbols ??= identifiers(core + '\n' + note.body);
      if (overlap(query.symbols, symbols)) {
        reasons.push('symbol');
        score += 12;
      }
    }
    const via = query.imports?.size ? note.files.map((f) => query.imports!.get(f)).find(Boolean) : undefined;
    if (via) {
      reasons.push('import');
      score += via.length === 2 ? 6 : 3;
    }
    if (excluded && overlap(words, excluded) >= 2) {
      reasons.push('ruled_out');
      score += 5;
    }
    return { score, reasons, via };
  };
}
