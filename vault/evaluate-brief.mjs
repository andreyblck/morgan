// Offline comparison. Reads a local Vault checkout and prints aggregate counts only.
import { collectNotes, Index } from './src/index.ts';

const [, , clone, prefix] = process.argv;
if (!clone || !prefix || !/^[A-Z][A-Z0-9]{1,19}$/.test(prefix)) {
  throw Error('Usage: node --import tsx evaluate-brief.mjs /path/to/vault-clone APP');
}
const notes = await collectNotes(clone);
if (!notes.length) throw Error('No notes found in this checkout.');
const index = new Index();
await index.open();
if (index.error) throw Error(index.error);
index.rebuild(notes);
const pattern = new RegExp('\\b' + prefix + '-[0-9]+\\b', 'gi');
const stats = {
  search: { top1: 0, top3: 0, chars: 0, unrelated: 0 },
  brief: { top1: 0, top3: 0, chars: 0, unrelated: 0 },
};
let queries = 0;
for (const project of new Set(notes.map((n) => n.project))) {
  const known = new Map();
  for (const note of notes) {
    if (note.project !== project || !['open', 'active'].includes(note.status)) continue;
    const text = [note.title, note.cause, note.body, ...note.files].join(' ');
    for (const key of text.toUpperCase().match(pattern) ?? []) {
      if (!known.has(key)) known.set(key, new Set());
      known.get(key).add(note.path);
    }
  }
  for (const [text, relevant] of known) {
    queries++;
    for (const [method, counters] of Object.entries(stats)) {
      const hits = method === 'brief' ? index.brief(project, text) : index.query({ text, project, limit: 10 });
      counters.chars += JSON.stringify(hits).length;
      counters.top1 += Number(relevant.has(hits[0]?.path));
      counters.top3 += Number(hits.slice(0, 3).some((hit) => relevant.has(hit.path)));
      counters.unrelated += hits.filter((hit) => !relevant.has(hit.path)).length;
    }
  }
}
console.log(JSON.stringify({ queries, ...stats }, null, 2));
