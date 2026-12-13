import type { IndexedNote } from './index.js';
import { freshnessBase } from './tools/read.js';
import { git } from './git.js';
import { isHexSha } from './project.js';

export interface Change {
  sha: string;
  time: number;
  title: string;
  files: string[];
}

// A bounded, derived memory of accepted changes. Each query can be replayed
// from a Git ref and a Vault snapshot. Never store user prompts or raw diffs.
export const historyDepth = 2400;
const issuePattern = /\b[A-Z][A-Z0-9]{1,15}-\d+\b/gi;
export const keys = (title: string) => [...new Set(title.toUpperCase().match(issuePattern) ?? [])];
const code =
  /\.(?:[cm]?[jt]sx?|py|go|rs|rb|java|kt|cs|swift|scala|exs?|php|sh|vue|svelte|dart|cpp|cxx|cc|c|h|hpp|sql|graphql|proto|css|scss)$/i;
export const testFile = (f: string) =>
  /(?:^|[./_-])(?:tests?|specs?|__tests__|e2e|fixtures?|__mocks__|it)(?:[./_-]|$)/i.test(f);
export const sourceFile = (f: string) =>
  f.length <= 220 &&
  !f.startsWith('/') &&
  !f.startsWith('-') &&
  code.test(f) &&
  !/(?:^|\/)(?:\.|node_modules\/|dist\/|build\/|vendor\/|generated\/|migrations\/)|[\x00-\x1f\\]|(?:\.min|\.generated|\.d)\./i.test(
    f,
  );

// NUL-delimited paths, no patch, email, body or working tree content. Exclude
// apparent root commits in shallow clones (they look like every file changed).
export async function loadChanges(dir: string, head: string, count = historyDepth, before?: number): Promise<Change[]> {
  if (!isHexSha(head)) return [];
  const log = await git(
    [
      '-c',
      'log.showSignature=false',
      'log',
      '--no-merges',
      '--min-parents=1',
      '--no-renames',
      '--no-notes',
      '--no-decorate',
      '--diff-filter=AM',
      '--name-only',
      '-z',
      '--format=%x00%H%x00%ct%x00%s',
      '-n',
      String(count),
      ...(before ? ['--before=@' + before] : []),
      head,
      '--',
    ],
    dir,
    { localOnly: true, timeout: 3000 },
  );
  if (!log.ok) throw new Error('Git history unavailable');
  const changes: Change[] = [];
  for (const record of log.stdout.slice(1).split('\0\0')) {
    const [sha, date, title, ...paths] = record.split('\0');
    if (!sha || !isHexSha(sha) || !date || !title) continue;
    const files = paths.map((f) => f.replace(/^\n/, '')).filter(sourceFile);
    changes.push({ sha, time: Number(date), title: title.slice(0, 400), files });
  }
  return changes;
}

const stop = new Set(
  'the and from for into that this was have new with after before only still does not fix feat chore refactor update add use test tests spec src apps packages dist when now just are without its should then you instead never data other than what how why merge app service services util utils index com'.split(
    ' ',
  ),
);
const tokenize = (value: string) =>
  new Set(
    value
      .replace(issuePattern, ' ')
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .map((t) => (t.length > 4 ? t.replace(/s$/, '') : t))
      .filter((t) => t.length >= 3 && !stop.has(t) && !/^\d+$/.test(t)),
  );
type Observation = { group: string; source: string; files: string[]; words: Set<string> };
type Link = { file: string; group: string; source: string; strength: number };
type CommitRef = { sha: string; files: string[] };
export class HistoryIndex {
  private readonly byTicket = new Map<string, CommitRef[]>();
  private documents: Observation[] = [];
  private postings = new Map<string, number[]>();
  private paths = new Map<string, number[]>();
  private names = new Map<string, string[]>();
  private stems = new Map<string, Set<string>>();

  constructor(changes: Change[], notes: IndexedNote[], live?: Set<string>) {
    for (const c of changes) {
      if (c.files.length <= 12 && isHexSha(c.sha)) {
        const files = c.files.filter((f) => sourceFile(f) && (!live || live.has(f)));
        // A literal mention is not a claim that the commit fixed the ticket.
        if (files.length)
          for (const key of keys(c.title)) {
            const refs = this.byTicket.get(key) ?? [];
            refs.push({ sha: c.sha.slice(0, 12), files });
            this.byTicket.set(key, refs);
          }
      }
    }
    // A literal issue lookup needs no tokenization or co-change graph.
    this.prepare = () => this.buildRanking(changes, notes, live);
  }

  private prepare: (() => void) | null;
  private ensureRanking() {
    if (!this.prepare) return;
    this.prepare();
    this.prepare = null;
  }

  private buildRanking(changes: Change[], notes: IndexedNote[], live?: Set<string>) {
    const record = (title: string, files: string[], source: string, group: string) => {
      if (files.length > 12) return;
      const paths = [...new Set(files.filter((f) => sourceFile(f) && (!live || live.has(f))))];
      if (!paths.length) return;
      const words = tokenize(title);
      const ref = this.documents.push({ files: paths, words, source, group }) - 1;
      for (const [items, map] of [
        [words, this.postings],
        [paths, this.paths],
      ] as const) {
        for (const key of items) {
          const list = map.get(key);
          if (list) list.push(ref);
          else map.set(key, [ref]);
        }
      }
    };
    for (const c of changes) {
      record(c.title, c.files, c.sha.slice(0, 12), keys(c.title)[0] ?? c.title.toLowerCase());
    }
    for (const n of notes) {
      if (n.type !== 'finding' || n.status !== 'active') continue;
      record(n.title, n.files, n.path, keys(n.title + ' ' + n.cause)[0] ?? n.title.toLowerCase());
    }
    for (const file of this.paths.keys()) {
      const name = tokenize(file.split('/').pop()!);
      this.stems.set(file, name);
      for (const word of tokenize(file)) {
        const list = this.names.get(word);
        if (list) list.push(file);
        else this.names.set(word, [file]);
      }
    }
  }

  has(file: string) {
    this.ensureRanking();
    return this.paths.has(file);
  }

  lookup(task: string) {
    const linked = [];
    for (const ticket of keys(task)) {
      const refs = this.byTicket.get(ticket);
      if (!refs) continue;
      const touched = [...new Set(refs.slice(0, 2).flatMap((r) => r.files))];
      linked.push({
        ticket,
        mentions: refs.length,
        commits: refs.slice(0, 2).map((r) => r.sha),
        files: touched.filter((f) => !testFile(f)).slice(0, 2),
        tests: touched.filter(testFile).slice(0, 1),
      });
      if (linked.length === 2) break;
    }
    return linked;
  }

  // Three votes: terms in paths, related work described in prior titles, and
  // files edited together. Treat a repeated ticket as one vote per candidate.
  suggest(task: string, files: string[] = []) {
    this.ensureRanking();
    const input = new Set(files.map((file) => file.replaceAll('\\', '/').replace(/^\.\//, '')));
    const linked: Link[] = [];
    const words = tokenize(task);
    const nameScores = new Map<string, number>();
    for (const word of words) {
      const refs = this.names.get(word);
      if (!refs) continue;
      for (const f of refs) {
        if (input.has(f)) continue;
        const value = Math.log1p(this.paths.size / refs.length) * (this.stems.get(f)!.has(word) ? 1 : 0.45);
        nameScores.set(f, (nameScores.get(f) ?? 0) + value);
      }
    }
    const scores = new Map<number, { n: number; value: number }>();
    for (const word of words) {
      const refs = this.postings.get(word);
      if (!refs) continue;
      const weight = Math.log1p(this.documents.length / refs.length);
      for (const i of refs) {
        const s = scores.get(i) ?? { n: 0, value: 0 };
        s.n++;
        s.value += weight;
        scores.set(i, s);
      }
    }
    for (const [i, { n, value }] of scores) {
      if (n < 2) continue;
      const doc = this.documents[i]!;
      const strength = (value * n) / (4 + Math.sqrt(doc.words.size)) / Math.sqrt(doc.files.length);
      for (const file of doc.files) {
        if (!input.has(file)) linked.push({ file, strength, group: doc.group, source: doc.source });
      }
    }
    const co: Link[] = [];
    for (const anchor of input) {
      for (const i of this.paths.get(anchor) ?? []) {
        const doc = this.documents[i]!;
        for (const file of doc.files) {
          if (!input.has(file))
            co.push({ file, group: doc.group, source: doc.source, strength: 1 / Math.sqrt(doc.files.length - 1) });
        }
      }
    }
    // A large batch is weaker evidence than a small change. Dampen the
    // contribution of ubiquitous files and cap text votes to avoid pileups.
    const combine = (links: Link[], paired: boolean) => {
      const combined = new Map<string, Map<string, Link>>();
      for (const link of links) {
        let evidence = combined.get(link.file);
        if (!evidence) {
          evidence = new Map();
          combined.set(link.file, evidence);
        }
        if ((evidence.get(link.group)?.strength ?? 0) < link.strength) evidence.set(link.group, link);
      }
      const ranked = [];
      for (const [file, byGroup] of combined) {
        const support = byGroup.size;
        const best = [...byGroup.values()].sort((a, b) => b.strength - a.strength);
        const freq = this.paths.get(file)!.length;
        const score =
          best.slice(0, paired ? Infinity : 4).reduce((s, v) => s + v.strength ** (paired ? 1 : 2), 0) /
          (freq + 3) ** (paired ? 0.44 : 0.25);
        ranked.push({ file, support, score, evidence: best.slice(0, 2).map((hit) => hit.source) });
      }
      return ranked.sort((a, b) => b.score - a.score || a.file.localeCompare(b.file));
    };
    const byTask = combine(linked, false);
    const byFile = combine(co, true);
    const filename = [...nameScores.entries()]
      .map(([file, score]) => ({ file, score: score ** 2 / (2 + this.stems.get(file)!.size) }))
      .sort((a, b) => b.score - a.score);
    const candidates = new Map<
      string,
      { file: string; text: number; name: number; peer: number; support: number; touches: number }
    >();
    const candidate = (file: string) => {
      if (!candidates.has(file))
        candidates.set(file, { file, text: 0, name: 0, peer: 0, support: 0, touches: this.paths.get(file)!.length });
      return candidates.get(file)!;
    };
    for (const { file, score } of byTask) candidate(file).text = score;
    for (const { file, score } of filename) candidate(file).name = score;
    for (const { file, score, support } of byFile) {
      candidate(file).peer = score;
      candidate(file).support = support;
    }
    // Log compression keeps many weak matches from dominating independent
    // evidence. These are ordering weights, not probabilities.
    const cap = (s: number, base: number) => Math.log1p(s / base);
    const mix = [...candidates.values()]
      .map((item) => {
        const { text, name, peer, touches } = item;
        const score = (cap(text, 4) + cap(name, 4) + cap(peer, 0.16) * 1.4) * (1 + 0.1 * Math.log(touches));
        return { ...item, score };
      })
      .sort((a, b) => b.score - a.score);
    return { byTask, byFile, filename, mix };
  }
}

type Ranking = ReturnType<HistoryIndex['suggest']>;

// Review mode may abstain. Require repeated co-change AND a clear lead
// over alternatives. A test is a place to inspect, never proof of coverage.
export function reviewTest(ranking: Ranking) {
  const candidates = ranking.mix.filter((c) => testFile(c.file) && c.support >= 2);
  const [first, second] = candidates;
  if (!first || first.score + (first.score - (second?.score ?? 0)) < 7) return null;
  const link = ranking.byFile.find((x) => x.file === first.file)!;
  return { file: first.file, co_changes: link.support, evidence: link.evidence };
}

export function exploreFiles(ranking: Ranking) {
  return ranking.mix
    .filter((r) => !testFile(r.file))
    .slice(0, 3)
    .map((r) => {
      const sources = r.peer ? ranking.byFile : ranking.byTask;
      const evidence = sources.find((link) => link.file === r.file)?.evidence ?? [];
      const signals = [r.text && 'task', r.name && 'path', r.peer && 'co-change'].filter(Boolean);
      return { file: r.file, signals, evidence: evidence.slice(0, 1) };
    });
}

// One cache per MCP server. Both the checkout tip and the Vault index epoch
// are part of its identity. Concurrent readers share a single build.
export class HistoryIndexCache {
  private current?: { key: string; index: Promise<HistoryIndex | null> };

  async load(dir: string, project: string, epoch: number, notes: () => IndexedNote[]) {
    const base = await freshnessBase(dir);
    if (!base) return null;
    const key = JSON.stringify([dir, project, base.sha, epoch]);
    if (this.current?.key !== key) {
      const index = buildMap(dir, base.sha, notes()).catch(() => null);
      this.current = { key, index };
    }
    const pending = this.current;
    const map = await pending.index;
    // A transient timeout must not disable recall until the next commit.
    if (!map && this.current === pending) delete this.current;
    return map ? { map, against: base.label + '@' + base.sha.slice(0, 10) } : null;
  }
}

async function buildMap(dir: string, head: string, notes: IndexedNote[]) {
  const tree = await git(['ls-tree', '--full-tree', '-r', '--name-only', '-z', head, '--'], dir, {
    localOnly: true,
    timeout: 3000,
  });
  if (!tree.ok) return null;
  const live = new Set(tree.stdout.split('\0').filter(sourceFile));
  const changes = await loadChanges(dir, head);
  return new HistoryIndex(changes, notes, live);
}
