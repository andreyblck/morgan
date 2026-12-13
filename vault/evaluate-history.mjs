// Offline replay. No worktree changes, no notes, paths, ids or subjects in stdout.
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { Index, toIndexed } from './src/index.ts';
import { parseNote } from './src/notes.ts';
import {
  loadChanges,
  keys,
  HistoryIndex,
  sourceFile,
  testFile,
  historyDepth,
  reviewTest,
  exploreFiles,
} from './src/history.ts';
import { resolveProject, isHexSha } from './src/project.ts';
import { git } from './src/git.ts';
const [, , vault, prefix, start, end, ...projects] = process.argv;
if (!projects.length || !/^[A-Z][A-Z0-9]{1,15}$/.test(prefix) || !(Date.parse(start) < Date.parse(end)))
  throw Error('Usage: node --import tsx evaluate-history.mjs VAULT PREFIX START END CHECKOUT...');
const cutoff = Date.parse(start) / 1000;
const until = Date.parse(end) / 1000;
process.env.GIT_NO_LAZY_FETCH = '1';

// Read the actual earlier Vault commit so future status edits cannot affect the baseline.
async function snapshot() {
  const ref = (await git(['rev-list', '-1', '--before=@' + (cutoff - 1), 'HEAD'], vault)).stdout.trim();
  if (!isHexSha(ref)) throw Error('No prior Vault snapshot');
  const tree = await git(['ls-tree', '-r', '-z', ref, '--', 'projects'], vault);
  if (!tree.ok) throw Error('Cannot read Vault tree');
  const blobs = tree.stdout
    .split('\0')
    .map((line) =>
      /^100\d+ blob ([a-f0-9]+)\t(projects\/[a-z0-9-]+\/(?:findings|trails)\/[0-9A-HJKMNP-TV-Z]{26}[^/]*\.md)$/.exec(line),
    )
    .filter(Boolean);
  if (!blobs.length) throw Error('Empty Vault snapshot');
  const data = execFileSync('git', ['cat-file', '--batch'], {
    cwd: vault,
    input: blobs.map((x) => x[1] + '\n').join(''),
    maxBuffer: 128 * 1024 * 1024,
  });
  const out = [];
  let pos = 0;
  for (const [, sha, path] of blobs) {
    const eol = data.indexOf(10, pos);
    const [oid, kind, bytes] = data.toString('ascii', pos, eol).split(' ');
    if (oid !== sha || kind !== 'blob') throw Error('Missing blob');
    const note = parseNote(data.toString('utf8', eol + 1, eol + 1 + Number(bytes)));
    if (!('invalid' in note)) out.push(toIndexed({ path, ...note }));
    pos = eol + 2 + Number(bytes);
  }
  return out;
}
const raw = await snapshot();
const metrics = {};
const stats = { wins: 0, losses: 0, both: 0, neither: 0 };
const tally = (k) => (stats[k] = (stats[k] ?? 0) + 1);
function measure(key, predictions, actual) {
  const predicted = predictions.slice(0, 3);
  const m = (metrics[key] ??= { trials: 0, answered: 0, top1: 0, top3: 0, suggestions: 0, correct: 0 });
  m.trials++;
  if (predicted.length) m.answered++;
  m.top1 += Number(actual.has(predicted[0]));
  const hit = predicted.some((f) => actual.has(f));
  m.top3 += Number(hit);
  m.suggestions += predicted.length;
  m.correct += predicted.filter((f) => actual.has(f)).length;
  return hit;
}
for (const [order, dir] of projects.entries()) {
  const { project } = await resolveProject(resolve(dir));
  if (!project) throw Error('No project identity');
  const head = (await git(['rev-parse', 'refs/remotes/origin/main'], dir)).stdout.trim();
  const old = await loadChanges(dir, head, historyDepth, cutoff - 1);
  const rows = await loadChanges(dir, head, 9000, until - 1);
  if (!old.length || old.some((c) => c.time >= cutoff) || !rows.some((c) => c.time < cutoff))
    throw Error('Insufficient or overlapping replay history');
  const notes = raw.filter(
    (n) =>
      n.project === project.slug &&
      n.path.startsWith('projects/' + project.slug + '/') &&
      Date.parse(n.created) / 1000 < cutoff,
  );
  const base = new Index();
  base.rebuild(notes);
  // Only past paths are candidates. Do not filter with the future checkout tree.
  const brain = new HistoryIndex(old, notes);
  const gitOnly = new HistoryIndex(old, []);
  const prior = new Set([
    ...old.flatMap((c) => keys(c.title)),
    ...notes.flatMap((n) => keys(n.title + ' ' + n.cause + ' ' + n.body)),
  ]);
  const titles = new Set(old.map((c) => c.title.toLowerCase()));
  const popular = new Map();
  for (const c of old) for (const f of c.files) popular.set(f, (popular.get(f) ?? 0) + 1);
  const topFiles = [...popular.keys()]
    .filter((f) => !testFile(f))
    .sort((a, b) => popular.get(b) - popular.get(a))
    .slice(0, 4);
  const paths = (links) =>
    links
      .map((x) => x.file)
      .filter((f) => !testFile(f))
      .slice(0, 3);
  const seen = new Set();
  const trials = [];
  for (const c of rows.filter((c) => c.time >= cutoff && c.time < until).sort((a, b) => a.time - b.time)) {
    const numbers = keys(c.title).filter((k) => k.startsWith(prefix + '-'));
    if (numbers.length !== 1 || seen.has(numbers[0])) continue;
    seen.add(numbers[0]);
    tally('unique');
    if (prior.has(numbers[0])) {
      tally('repeat');
      continue;
    }
    const actual = new Set(c.files.filter((f) => !testFile(f)));
    const tests = new Set(c.files.filter(testFile));
    const text = c.title
      .replace(/\b[a-z][a-z0-9]*-\d+\b/gi, ' ')
      .replace(/\S+[/\\]\S+|\S+\.(?:[tj]sx?|go|py|rs)\b/gi, ' ')
      .trim();
    if (actual.size === 0 || c.files.length > 12 || text.length < 15 || titles.has(c.title.toLowerCase())) continue;
    tally('project' + order);
    trials.push({ text, actual, tests, c });
  }
  for (const [i, { text, actual, tests, c }] of trials.entries()) {
    const baseline = (files) => [
      ...new Set(
        base
          .brief(project.slug, text, files)
          .flatMap((h) => h.files)
          .filter((f) => sourceFile(f) && !testFile(f) && !files.includes(f)),
      ),
    ];
    const prediction = brain.suggest(text);
    const shortlist = paths(exploreFiles(prediction));
    measure('popular', topFiles, actual);
    measure('filenames', paths(prediction.filename), actual);
    measure('titles', paths(prediction.byTask), actual);
    measure('gitOnly', paths(gitOnly.suggest(text).mix), actual);
    measure('shuffled', shortlist, trials[(i + Math.floor(trials.length / 2)) % trials.length].actual);
    const oldHit = measure('brief', baseline([]), actual);
    const newHit = measure('explore', shortlist, actual);
    // Stress test for hindsight leakage. Remove all words in the target filenames.
    const terms = (s) =>
      s
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u);
    const excluded = new Set([...actual].flatMap((f) => terms(f.split('/').pop())));
    const masked = terms(text)
      .filter((t) => t && !excluded.has(t))
      .join(' ');
    if (masked.length >= 15) {
      measure('maskedExplore', paths(exploreFiles(brain.suggest(masked))), actual);
      measure(
        'maskedBrief',
        [
          ...new Set(
            base
              .brief(project.slug, masked)
              .flatMap((h) => h.files)
              .filter((f) => sourceFile(f) && !testFile(f)),
          ),
        ],
        actual,
      );
    }
    tally(newHit ? (oldHit ? 'both' : 'wins') : oldHit ? 'losses' : 'neither');
    measure('explore' + order, shortlist, actual);
    measure('brief' + order, baseline([]), actual);
    if ([...actual].some((f) => brain.has(f))) measure('seen', shortlist, actual);
    const anchor = [...actual].sort()[parseInt(c.sha.slice(0, 7), 16) % actual.size];
    const target = new Set([...actual].filter((f) => f !== anchor));
    if (target.size) {
      if (masked.length >= 15) {
        measure('maskedPeerExplore', paths(exploreFiles(brain.suggest(masked, [anchor]))), target);
        measure(
          'maskedPeerBrief',
          [
            ...new Set(
              base
                .brief(project.slug, masked, [anchor])
                .flatMap((h) => h.files)
                .filter((f) => sourceFile(f) && !testFile(f) && f !== anchor),
            ),
          ],
          target,
        );
      }
      const rest = brain.suggest(text, [anchor]);
      measure('peerBrief', baseline([anchor]), target);
      measure('peerGraph', paths(rest.byFile), target);
      measure('peerExplore', paths(exploreFiles(rest)), target);
    }
    const review = brain.suggest(text, [...actual].slice(0, 8));
    const chosen = reviewTest(review);
    const proposed = chosen ? [chosen.file] : [];
    measure('review', proposed, tests);
    const rawTests = review.mix.filter((r) => testFile(r.file)).map((r) => r.file);
    measure('allTests', rawTests, tests);
    if ([...tests].some((f) => brain.has(f))) measure('knownTests', rawTests, tests);
  }
}
if (!metrics.explore) throw Error('No eligible tasks');
console.log(JSON.stringify({ start, end, stats, metrics }, null, 2));
