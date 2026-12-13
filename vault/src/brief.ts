import { noteSignals, requestSignals, type CodeContext } from './signals.js';
import { TeamMemory, context } from './memory.js';
import type { IndexedNote } from './index.js';

// Project-local document frequencies. Common words in a team's own vocabulary
// carry less weight than a distinctive symbol, even for mixed-language queries.
const ticket = /(?<![\p{L}\p{N}])[a-z][a-z0-9]{1,19}-[0-9]+(?![\p{L}\p{N}])/giu;
const noise = new Set(
  'and the for from with this that when why what how fix bug issue task file files test tests src index com github tsx json'.split(
    ' ',
  ),
);
const terms = (s: string) =>
  new Set(
    s
      .replace(ticket, ' ')
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((t) => t.length >= 3 && !noise.has(t) && !/^\d+$/.test(t)),
  );
const ids = (s: string) => new Set((s.match(ticket) ?? []).map((t) => t.toUpperCase()));
const normalize = (file: string) => file.replaceAll('\\', '/').replace(/^\.\//, '');
const clip = (value: string, size: number) => (value.length > size ? value.slice(0, size - 1) + '…' : value);

function prepare(note: IndexedNote, memory: TeamMemory) {
  const summary = memory.summarize(note);
  const d = note.decision;
  const core = [
    note.title,
    note.cause,
    ...note.files,
    ...(d?.aliases ?? note.aliases ?? []),
    d?.topic,
    d?.source,
    d?.link?.contract,
  ].join(' ');
  return {
    note,
    summary,
    signal: noteSignals(note, core),
    words: terms(core),
    title: terms(note.title),
    primary: ids(core),
    mentions: ids([note.body, ...summary.tickets].join(' ')),
    files: note.files.map(normalize),
  };
}

export class BriefIndex {
  private readonly entries: ReturnType<typeof prepare>[];
  private readonly frequency = new Map<string, number>();

  constructor(notes: IndexedNote[], project: string) {
    const memory = new TeamMemory(notes, project);
    this.entries = notes
      .filter(
        (n) =>
          n.project === project &&
          n.path.startsWith('projects/' + project + '/') &&
          ((n.type === 'decision' &&
            n.decision &&
            n.status === 'active' &&
            n.path.startsWith('projects/' + project + '/decisions/')) ||
            (n.type === 'finding' && n.status === 'active') ||
            (n.type === 'trail' && n.status === 'open')),
      )
      .map((n) => prepare(n, memory));
    for (const entry of this.entries) {
      for (const term of entry.words) this.frequency.set(term, 1 + (this.frequency.get(term) ?? 0));
    }
  }

  query(task: string, files: string[] = [], limit = 3, cross = false, code?: CodeContext) {
    const today = new Date().toISOString().slice(0, 10);
    const issues = [...ids(task)];
    const paths = files.map(normalize);
    const vocabulary = terms(task);
    const query = requestSignals(task, code);
    const tokens = [...vocabulary].filter((t) => this.frequency.has(t));
    const ranked = [];
    for (const entry of this.entries) {
      const { note } = entry;
      const direct = issues.find((id) => entry.primary.has(id));
      const issue = direct ?? issues.find((id) => entry.mentions.has(id));
      const file = paths.find((p) => entry.files.includes(p));
      const matches = tokens.filter((t) => entry.words.has(t));
      // One generic overlap is a poor reason to interrupt a task. A missing
      // ticket alone should never yield every note with the same prefix.
      const extra = entry.signal(query, vocabulary);
      if (!issue && !file && !extra.score && matches.length < 2) {
        const only = matches[0];
        if (
          !only ||
          issues.length ||
          paths.length ||
          only.length < 5 ||
          this.frequency.get(only)! > Math.max(1, this.entries.length * 0.02)
        )
          continue;
      }
      const relevance = matches.reduce(
        (sum, t) => sum + (entry.title.has(t) ? 2 : 1) * Math.log1p(this.entries.length / this.frequency.get(t)!),
        0,
      );
      const priority = (direct ? 8 : issue ? 4 : 0) + (file ? 1 : 0) + (extra.reasons.includes('diagnostic') ? 2 : 0);
      const summary = entry.summary;
      const due = note.decision?.review_on && note.decision.review_on <= today;
      // Feedback only changes ordering among comparable matches. Keep direct evidence visible.
      const trust = summary.conflict || due ? -1 : Math.min(2, summary.reports) * 0.15;
      ranked.push({ note, summary, extra, priority, relevance: relevance + trust + extra.score, issue, file, matches });
    }
    ranked.sort(
      (a, b) =>
        b.priority - a.priority ||
        b.relevance - a.relevance ||
        b.note.created.localeCompare(a.note.created) ||
        a.note.path.localeCompare(b.note.path),
    );
    return ranked.slice(0, limit).map(({ note, summary, extra, issue, file, matches }) => ({
      ...(extra.reasons.length ? { signals: extra.reasons } : {}),
      ...(extra.via ? { via: extra.via } : {}),
      ...context(note, summary, cross, today),
      path: note.path,
      type: note.type,
      date: note.created.slice(0, 10),
      matched: [issue, file, ...matches.slice(0, 4)].filter((t): t is string => !!t).map((t) => clip(t, 100)),
      title: clip(note.title, 150),
      ...(note.type === 'finding' ? { cause: clip(note.cause, 180) } : {}),
      files: [...new Set([...(file ? [file] : []), ...note.files.map(normalize)])].slice(0, 2).map((f) => clip(f, 100)),
    }));
  }
}
