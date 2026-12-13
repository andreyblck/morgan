import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Index, type IndexedNote } from '../src/index.js';
import { makeFixture, TRAIL_BODY } from './fixture.js';
import { startServer } from './rpc.js';

function note(id: string, fields: Partial<IndexedNote> = {}): IndexedNote {
  return {
    path: 'projects/acme--app/findings/' + id + '.md',
    project: 'acme--app',
    type: 'finding',
    status: 'active',
    title: 'Older results replace the latest query',
    cause: 'Missing request sequence',
    files: ['src/search.ts'],
    author: '',
    created: '2026-01-01',
    sha: '',
    body: '',
    ...fields,
  };
}

test('brief ranks exact keys, files and split symbols, never unrelated projects or retired work', () => {
  const index = new Index();
  const ticket = note('a', { title: 'APP-123 stale list', files: [] });
  const file = note('b', { title: 'stale list', files: ['src/ResultCache.ts'] });
  const body = note('c', { body: 'Related: APP-123. Private body.' });
  index.rebuild([
    ticket,
    file,
    body,
    note('d', { title: 'APP-1234', status: 'superseded' }),
    note('e', { title: 'APP-123', status: 'closed', type: 'trail' }),
    note('f', { title: 'APP-123', project: 'acme--other' }),
    note('g', { title: 'APP-123', path: 'projects/acme--other/findings/g.md' }),
  ]);
  const exact = index.brief('acme--app', 'app-123');
  assert.deepEqual(
    exact.map((r) => r.path),
    [ticket.path, body.path],
  );
  assert.deepEqual(exact[0]!.matched, ['APP-123']);
  assert.equal(JSON.stringify(exact).includes('Private body'), false);
  assert.deepEqual(index.brief('acme--app', 'APP-12'), []);
  assert.deepEqual(index.brief('acme--app', 'APP-999'), []);
  assert.deepEqual(index.brief('acme--app', 'the file'), []);
  assert.equal(index.brief('acme--app', 'stale list', ['./src/ResultCache.ts'])[0]!.path, file.path);
  assert.equal(index.brief('acme--app', 'проверь result cache')[0]!.path, file.path);
  const overloaded = Array.from({ length: 6 }, (_, i) =>
    note(String(i), { title: 'APP-70 ' + 'long '.repeat(90), cause: 'details '.repeat(100) }),
  );
  index.rebuild(overloaded);
  const selected = index.brief('acme--app', 'APP-70');
  assert.equal(selected.length, 3);
  assert.ok(selected.every((r) => r.title.length <= 150 && r.cause!.length <= 180));
  index.rebuild([]);
  assert.deepEqual(index.brief('acme--app', 'APP-123'), []);
});

test('brief via MCP refreshes after a write, keeps evidence behind read and explains invalid fields', async () => {
  const fx = makeFixture();
  const srv = await startServer({ env: { MORGAN_VAULT_REPO: fx.repo, MORGAN_VAULT_DATA: fx.data() }, cwd: fx.proj });
  try {
    const task = 'APP-24';
    assert.deepEqual((await srv.tool('brief', { task })).results, []);
    const invalid = await srv.tool('write', {
      type: 'trail',
      fields: { title: task, goal: task, files: [] },
      body: TRAIL_BODY,
    });
    assert.equal(invalid.code, 'unknown_field');
    assert.match(String(invalid.detail), /goal and files/);
    const saved = await srv.tool('write', {
      type: 'trail',
      fields: { goal: task + ' stalled import', files: [] },
      body: TRAIL_BODY,
    });
    assert.equal(saved.ok, true, JSON.stringify(saved));
    const result = await srv.tool('brief', { task, limit: 1 });
    assert.equal(result.ok, true);
    assert.equal(result.project, 'acme--repo');
    const hits = result.results as Array<Record<string, unknown>>;
    assert.equal(hits.length, 1);
    assert.equal(hits[0]!.path, saved.path);
    assert.equal(hits[0]!.type, 'trail');
    assert.ok(!('body' in hits[0]!) && !('verify' in hits[0]!));
    assert.equal((await srv.tool('read', { path: saved.path })).ok, true);
  } finally {
    await srv.close();
    fx.cleanup();
  }
});

test('brief works without a connected vault', async () => {
  const server = await startServer();
  try {
    assert.equal((await server.tool('brief', { task: 'APP-1' })).code, 'not_configured');
  } finally {
    await server.close();
  }
});
