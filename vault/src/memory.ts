import type { IndexedNote } from './index.js';
import { decisionFields, feedbackFields, vocabulary } from './schema/team.js';
import { ULID_RE } from './ulid.js';
import type { z } from 'zod';

export interface MemoryFields {
  decision?: z.infer<typeof decisionFields>;
  feedback?: z.infer<typeof feedbackFields>;
  aliases?: string[];
  prevention?: string;
}

// Hand-edited Markdown must pass the same field checks before it can influence ranking.
export function memoryFields(type: string, fm: Record<string, unknown>): MemoryFields {
  if (type === 'decision' || type === 'feedback') {
    const schema = type === 'decision' ? decisionFields : feedbackFields;
    const parsed = schema.safeParse(Object.fromEntries(Object.keys(schema.shape).map((k) => [k, fm[k]])));
    return parsed.success ? { [type]: parsed.data } : {};
  }
  if (type !== 'finding') return {};
  const aliases = vocabulary.safeParse(fm.aliases);
  return {
    ...(aliases.success && aliases.data ? { aliases: aliases.data } : {}),
    ...(typeof fm.prevention === 'string' ? { prevention: fm.prevention.slice(0, 240) } : {}),
  };
}

const noteId = (n: IndexedNote) => n.path.split('/').pop()!.slice(0, 26);
const active = (n: IndexedNote, dir: string) =>
  n.status === 'active' && n.path.startsWith('projects/' + n.project + '/' + dir + '/') && ULID_RE.test(noteId(n));
const tickets = (text: string): string[] => text.toUpperCase().match(/\b[A-Z][A-Z0-9]{1,15}-\d+\b/g) ?? [];
const incidentKeys = (n: IndexedNote) => [...new Set(tickets([n.title, n.cause, n.body].join(' ')))];
const groupKey = (cause: string, file: string) => JSON.stringify([cause.trim().toLowerCase().replace(/\s+/g, ' '), file]);
const short = (text: string) => (text.length > 120 ? text.slice(0, 119) + '…' : text);

export class TeamMemory {
  private events = new Map<string, IndexedNote[]>();
  private decisions: IndexedNote[] = [];
  private peers: IndexedNote[] = [];
  private groups = new Map<string, IndexedNote[]>();
  constructor(notes: IndexedNote[], project: string) {
    for (const n of notes) {
      if (n.type === 'decision' && n.decision && active(n, 'decisions')) {
        if (n.project === project) this.decisions.push(n);
        else if (n.decision.link?.project === project && n.project.split('--')[0] === project.split('--')[0])
          this.peers.push(n);
      }
      if (n.project !== project) continue;
      if (n.type === 'feedback' && n.feedback && active(n, 'feedback')) {
        const key = n.feedback.target;
        const list = this.events.get(key) ?? [];
        list.push(n);
        this.events.set(key, list);
      }
      if (n.type === 'finding' && active(n, 'findings') && n.cause.trim().length >= 16 && incidentKeys(n).length === 1) {
        for (const f of new Set(n.files)) {
          const key = groupKey(n.cause, f);
          const group = this.groups.get(key) ?? [];
          group.push(n);
          this.groups.set(key, group);
        }
      }
    }
  }

  summarize(n: IndexedNote) {
    const events = this.events.get(noteId(n)) ?? [];
    const reports = new Set<string>();
    const repeated = new Set<string>();
    const problems: IndexedNote[] = [];
    const original = incidentKeys(n);
    const examples = new Set<string>();
    for (const e of events) {
      const { ticket, outcome } = e.feedback!;
      if (outcome === 'contradicted' || outcome === 'stale') problems.push(e);
      else if (!original.includes(ticket)) {
        reports.add(ticket);
        if (outcome === 'recurred') {
          repeated.add(ticket);
          examples.add(e.path);
        }
      }
    }
    if (n.type === 'finding' && original.length === 1) {
      for (const f of n.files)
        for (const other of this.groups.get(groupKey(n.cause, f)) ?? []) {
          const ticket = incidentKeys(other)[0]!;
          if (!original.includes(ticket)) {
            repeated.add(ticket);
            examples.add(other.path);
          }
        }
    }
    const d = n.decision;
    const competing = d
      ? this.decisions.find((o) => o.path !== n.path && o.decision!.topic === d.topic && o.decision!.choice !== d.choice)
      : undefined;
    const peer = d?.link
      ? this.peers.find((o) => o.project === d.link!.project && o.decision!.link?.contract === d.link!.contract)
      : undefined;
    const conflict = problems.at(-1) ?? competing;
    return {
      tickets: [...new Set(events.map((e) => e.feedback!.ticket))],
      peer,
      conflict,
      reports: reports.size,
      repeated: repeated.size,
      examples: [...examples].slice(0, 2),
    };
  }
}

export type Summary = ReturnType<TeamMemory['summarize']>;
export function context(n: IndexedNote, s: Summary, cross: boolean, today: string) {
  const d = n.decision;
  const due = d?.review_on && d.review_on <= today;
  return {
    ...(d
      ? { topic: d.topic, reason: short(d.reason), revisit: short(d.revisit), ...(due ? { review_due: d.review_on } : {}) }
      : {}),
    ...(s.conflict
      ? { check_first: { reason: s.conflict.feedback?.outcome ?? 'competing_decision', path: s.conflict.path } }
      : {}),
    ...(s.reports ? { reuse_tickets: s.reports } : {}),
    ...(s.repeated >= 2 && n.type === 'finding' && !s.conflict
      ? {
          lesson: {
            other_tickets: s.repeated,
            inspect: s.examples,
            consider: n.prevention ?? 'Check whether a regression test can prevent this failure.',
          },
        }
      : {}),
    ...(cross && s.peer
      ? { related_contract: { contract: d!.link!.contract, project: s.peer.project, path: s.peer.path } }
      : {}),
  };
}

// A review queue, never an automatic diagnosis. An ambiguous ticket is excluded.
export function lessonCandidates(notes: IndexedNote[], files: string[] = [], limit = 3) {
  const filter = new Set(files.map((f) => f.replace(/^\.\//, '').replaceAll('\\', '/')));
  const byFile = new Map<string, Map<string, IndexedNote>>();
  for (const n of notes) {
    if (n.type !== 'finding' || !active(n, 'findings')) continue;
    const ids = incidentKeys(n);
    if (ids.length !== 1) continue;
    for (const file of n.files) {
      if (filter.size && !filter.has(file)) continue;
      const cases = byFile.get(file) ?? new Map<string, IndexedNote>();
      const current = cases.get(ids[0]!);
      if (!current || current.created < n.created) cases.set(ids[0]!, n);
      byFile.set(file, cases);
    }
  }
  const candidates = [];
  for (const [file, cases] of byFile) {
    if (cases.size < 3) continue;
    const phrases = new Map<string, Set<string>>();
    for (const [ticket, n] of cases) {
      const words = n.cause.toLowerCase().match(/[\p{L}\p{N}_]{3,}/gu) ?? [];
      for (let i = 2; i < words.length; i++) {
        const phrase = words.slice(i - 2, i + 1).join(' ');
        if (phrase.length < 19) continue;
        const support = phrases.get(phrase) ?? new Set<string>();
        support.add(ticket);
        phrases.set(phrase, support);
      }
    }
    const common = [...phrases.values()].filter((set) => set.size >= 3).sort((a, b) => b.size - a.size)[0];
    const examples = [...(common ?? cases.keys())]
      .map((ticket) => cases.get(ticket)!)
      .sort((a, b) => b.created.localeCompare(a.created))
      .slice(0, 3)
      .map((n) => n.path);
    candidates.push({ file, tickets: cases.size, shared_wording: common?.size ?? 0, examples });
  }
  const seen = new Set<string>();
  return candidates
    .sort((a, b) => b.shared_wording - a.shared_wording || b.tickets - a.tickets || a.file.localeCompare(b.file))
    .filter((c) => {
      const key = c.examples.join('\n');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit);
}
