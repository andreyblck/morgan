import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeFixture, TRAIL_BODY, git } from './fixture.js';
import { startServer } from './rpc.js';

test('session reminder only in configured projects and never clones', () => {
  const fx = makeFixture();
  try {
    const hook = fileURLToPath(new URL('../../plugin/vault/session.mjs', import.meta.url));
    const run = (repo: string, owners: string) =>
      execFileSync(process.execPath, [hook], {
        cwd: fx.proj,
        encoding: 'utf8',
        env: {
          ...process.env,
          CLAUDE_PROJECT_DIR: fx.proj,
          MORGAN_VAULT_REPO: repo,
          MORGAN_VAULT_DATA: fx.data(),
          MORGAN_VAULT_OWNERS: owners,
        },
      });
    assert.equal(run('', 'acme'), '');
    assert.equal(run(fx.repo, 'different'), '');
    const hint = JSON.parse(run(fx.repo, 'acme')).hookSpecificOutput;
    assert.equal(hint.hookEventName, 'SessionStart');
    assert.match(hint.additionalContext, /mcp__plugin_morgan_vault__brief/);
    assert.equal(existsSync(fx.data()), false);
  } finally {
    fx.cleanup();
  }
});

test('two teammates hand off an investigation, reject stale updates and resolve it with evidence', async () => {
  const fx = makeFixture();
  const session = (id: string) =>
    startServer({
      cwd: fx.proj,
      env: {
        MORGAN_VAULT_REPO: fx.repo,
        MORGAN_VAULT_DATA: fx.data(id),
        MORGAN_VAULT_PULL_TTL_MS: '0',
      },
    });
  const alice = await session('first');
  const bob = await session('second');
  const task = 'APP-742';
  const trail = {
    type: 'trail',
    fields: { goal: task + ' delayed notifications', files: ['src/queue.ts'] },
    body: TRAIL_BODY,
  };
  try {
    const parked = await alice.tool('write', trail);
    assert.equal(parked.ok, true);
    const hits = (await bob.tool('brief', { task })).results as { path: string }[];
    assert.equal(hits[0]?.path, parked.path);
    const resumed = await bob.tool('read', { path: hits[0]!.path });
    assert.match(String(resumed.body), /measure payload size/);
    const next = await bob.tool('write', {
      ...trail,
      continues: resumed.ulid,
      body: TRAIL_BODY.replace('measure payload size on a real send', 'check worker timeout'),
    });
    assert.equal(next.closed_trail, parked.path, JSON.stringify(next));
    const late = await alice.tool('write', { ...trail, continues: parked.ulid });
    assert.equal(late.code, 'trail_not_open');
    const open = await alice.tool('recent', { since: '2000-01-01', type: 'trail', status: 'open' });
    assert.deepEqual(
      (open.results as { path: string }[]).map((r) => r.path),
      [next.path],
    );
    const resolved = await alice.tool('write', {
      type: 'finding',
      continues: next.ulid,
      fields: {
        symptom: task + ' notification delay',
        cause: 'Queue timeout is measured in seconds instead of milliseconds',
        files: ['src/queue.ts'],
        confidence: 'Confirmed',
        verify: ['npm', 'test'],
      },
      body: 'Reproduced with a simulated clock.',
    });
    assert.equal(resolved.closed_trail, next.path, JSON.stringify(resolved));
    const final = await bob.tool('brief', { task });
    assert.deepEqual(
      (final.results as { path: string }[]).map((r) => r.path),
      [resolved.path],
    );
    const history = await bob.tool('read', { path: next.path });
    assert.equal((history.frontmatter as { closed_by: string }).closed_by, resolved.ulid);
    assert.match(String(history.body), /check worker timeout/);
    assert.equal(git(['rev-list', '--count', 'HEAD'], fx.repo), '3');
  } finally {
    await alice.close();
    await bob.close();
    fx.cleanup();
  }
});
