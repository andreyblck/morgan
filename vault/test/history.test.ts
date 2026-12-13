import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HistoryIndex, reviewTest, exploreFiles } from '../src/history.js';
import { makeFixture, git } from './fixture.js';
import { startServer } from './rpc.js';

const pair = ['catalog.ts', 'catalog.spec.ts'];
const change = (id: number, title: string, files = pair) => ({ sha: String(id).repeat(40), time: id, title, files });

test('HistoryIndex discounts repeated tickets and abstains on one-off pairings', () => {
  const map = new HistoryIndex([change(1, 'APP-1 catalog pagination'), change(2, 'APP-1 catalog pagination fix')], []);
  assert.equal(reviewTest(map.suggest('catalog pagination', [pair[0]!])), null);
  assert.deepEqual(map.lookup('app-12'), []);
  assert.equal(map.lookup('app-1 APP-1')[0]?.mentions, 2);
  assert.equal(reviewTest(map.suggest('catalog pagination')), null);
});

test('HistoryIndex only returns existing code, omits broad changes and separates guesses from mentions', () => {
  const map = new HistoryIndex(
    [
      change(1, 'APP-1', ['.env.ts', '../other.ts', 'gone.ts', 'generated/a.ts', 'node_modules/b.js']),
      change(2, 'APP-2', Array(13).fill('catalog.ts')),
      change(3, 'APP-3', ['catalog.ts', 'page.ts']),
    ],
    [],
    new Set(['catalog.ts', 'page.ts', '.env.ts', '../other.ts', 'generated/a.ts', 'node_modules/b.js']),
  );
  assert.deepEqual(map.lookup('APP-1 APP-2'), []);
  assert.deepEqual(exploreFiles(map.suggest('unrelated', ['./catalog.ts'])), [
    { file: 'page.ts', signals: ['co-change'], evidence: ['333333333333'] },
  ]);
  assert.deepEqual(exploreFiles(map.suggest('unrelated')), []);
});

test('MCP learns from Git without a Vault write, follows ref changes and respects notes-only mode', async () => {
  const fx = makeFixture();
  const server = await startServer({ env: { MORGAN_VAULT_REPO: fx.repo, MORGAN_VAULT_DATA: fx.data() }, cwd: fx.proj });
  try {
    const task = 'APP-42';
    assert.equal((await server.tool('brief', { task })).history, undefined);
    for (let i = 42; i < 46; i++) {
      for (const f of pair) writeFileSync(join(fx.proj, f), String(i));
      git(['add', '--', ...pair], fx.proj);
      git(['commit', '-qm', 'APP-' + i + ' catalog pagination private-subject'], fx.proj);
    }
    const hit = await server.tool('brief', { task });
    assert.deepEqual(hit.results, []);
    assert.doesNotMatch(JSON.stringify(hit), /private-subject|example.test/);
    const data = hit.history as { mentions: unknown[] };
    assert.deepEqual(data.mentions, [
      {
        ticket: task,
        mentions: 1,
        commits: [git(['rev-parse', 'HEAD~3'], fx.proj).slice(0, 12)],
        files: ['catalog.ts'],
        tests: ['catalog.spec.ts'],
      },
    ]);
    assert.equal((await server.tool('brief', { task, mode: 'notes' })).history, undefined);
    const found = await server.tool('brief', { task: 'catalog pagination', mode: 'explore' });
    assert.equal((found.history as { inspect: { file: string }[] }).inspect[0]?.file, 'catalog.ts');
    const review = await server.tool('brief', { task: 'catalog pagination', mode: 'review', files: ['catalog.ts'] });
    assert.equal((review.history as { test: { file: string } }).test.file, 'catalog.spec.ts');
    git(['rm', '--', ...pair], fx.proj);
    git(['commit', '-qm', 'retire catalog'], fx.proj);
    assert.equal((await server.tool('brief', { task })).history, undefined);
  } finally {
    await server.close();
    fx.cleanup();
  }
});
