import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { makeFixture } from './fixture.js';
import { startServer } from './rpc.js';
import { OVERRIDE_PATH } from '../src/projectContext.js';
import { Index, toIndexed } from '../src/index.js';
import { ulid } from '../src/ulid.js';

const decision = {
  topic: 'search/cache',
  choice: 'Cache by tenant and language',
  alternative: 'Global cache',
  reason: 'Tenant results differ',
  revisit: 'When the index is split',
  source: 'APP-101',
  files: ['src/search.ts'],
  aliases: ['поисковый кеш'],
  review_on: '2020-01-01',
};
const finding = {
  symptom: 'APP-201 stale results',
  cause: 'Tenant omitted from cache key',
  confidence: 'Confirmed',
  verify: ['npm', 'test'],
  files: ['src/search.ts'],
  prevention: 'Test two tenants with the same query',
};
const write = (type: string, fields: object) => ({ type, fields, body: 'Checked against the project test suite.' });
test('decision recall, aliases, review dates, duplicate protection and revision across teammates', async () => {
  const fx = makeFixture();
  const open = (id: string) =>
    startServer({
      cwd: fx.proj,
      env: { MORGAN_VAULT_DATA: fx.data(id), MORGAN_VAULT_REPO: fx.repo, MORGAN_VAULT_PULL_TTL_MS: '0' },
    });
  const a = await open('one'),
    b = await open('two');
  try {
    const save = await a.tool('write', write('decision', decision));
    assert.equal(save.ok, true, JSON.stringify(save));
    const response = await b.tool('brief', { task: 'поисковый кеш' });
    const hit = (response.results as Record<string, unknown>[])[0]!;
    assert.equal(hit.path, save.path);
    assert.equal(hit.review_due, decision.review_on);
    assert.equal(hit.reason, decision.reason);
    assert.ok((await b.tool('read', { path: save.path })).stale);
    assert.equal((await b.tool('write', write('decision', decision))).code, 'duplicate');
    const revision = write('decision', { ...decision, choice: 'Split the index', supersedes: save.ulid });
    const next = await b.tool('write', revision);
    assert.equal(next.ok, true, JSON.stringify(next));
    assert.equal((await a.tool('write', revision)).code, 'schema_error');
    const current = await a.tool('brief', { task: 'APP-101' });
    assert.deepEqual(
      (current.results as { path: string }[]).map((r) => r.path),
      [next.path],
    );
    assert.equal((await a.tool('write', { ...revision, continues: save.ulid })).code, 'schema_error');
  } finally {
    await a.close();
    await b.close();
    fx.cleanup();
  }
});

test('feedback needs local evidence and distinct tickets, corrections retract lessons', async () => {
  const fx = makeFixture();
  const s = await startServer({ cwd: fx.proj, env: { MORGAN_VAULT_DATA: fx.data(), MORGAN_VAULT_REPO: fx.repo } });
  try {
    const f = await s.tool('write', write('finding', finding));
    assert.equal(f.ok, true, JSON.stringify(f));
    const report = (ticket: string, override = {}) =>
      s.tool(
        'write',
        write('feedback', {
          ticket,
          outcome: 'recurred',
          evidence: 'Reproduced on second tenant in the search suite',
          target: f.ulid,
          ...override,
        }),
      );
    const first = async (task = 'APP-201') =>
      ((await s.tool('brief', { task, mode: 'notes' })).results as Record<string, unknown>[])[0]!;
    assert.equal((await report('APP-201')).code, 'schema_error');
    assert.equal((await report('APP-202', { target: ulid() })).code, 'schema_error');
    const event = await report('APP-202');
    assert.equal(event.ok, true, JSON.stringify(event));
    assert.equal((await report('app-202')).code, 'duplicate');
    assert.equal((await first()).lesson, undefined);
    assert.equal((await first('APP-202')).path, f.path);
    const second = await report('APP-203');
    assert.equal(second.ok, true, JSON.stringify(second));
    assert.deepEqual((await first()).lesson, {
      other_tickets: 2,
      inspect: [event.path, second.path],
      consider: finding.prevention,
    });
    const stale = await report('APP-204', { outcome: 'stale' });
    assert.equal((await first()).lesson, undefined);
    assert.deepEqual((await first()).check_first, { reason: 'stale', path: stale.path });
    assert.equal((await report('APP-204', { outcome: 'helped', supersedes: stale.ulid })).ok, true);
    assert.ok((await first()).lesson);
    assert.equal((await report('APP-203', { outcome: 'helped', supersedes: second.ulid })).ok, true);
    assert.equal((await first()).lesson, undefined);
    assert.equal((await s.tool('search', { query: 'Reproduced' })).results instanceof Array, true);
    assert.deepEqual((await s.tool('search', { query: 'Reproduced' })).results, []);
  } finally {
    await s.close();
    fx.cleanup();
  }
});

test('a contract needs explicit permission and reciprocal project links', async () => {
  const a = makeFixture(),
    b = makeFixture('https://github.com/acme/web.git');
  const start = (f: typeof a) =>
    startServer({
      cwd: f.proj,
      env: { MORGAN_VAULT_REPO: a.repo, MORGAN_VAULT_DATA: f.data(), MORGAN_VAULT_PULL_TTL_MS: '0' },
    });
  const api = await start(a),
    web = await start(b);
  try {
    const file = join(a.proj, OVERRIDE_PATH);
    mkdirSync(dirname(file), { recursive: true });
    const link = (project: string) => write('decision', { ...decision, link: { project, contract: 'search.v1' } });
    assert.equal((await api.tool('write', link('acme--web'))).ok, true);
    const related = async () =>
      ((await api.tool('brief', { task: 'APP-101' })).results as Record<string, unknown>[])[0]!.related_contract;
    writeFileSync(file, '## Vault\n- cross_project: true\n');
    assert.equal(await related(), undefined);
    const peer = await web.tool('write', link('acme--repo'));
    assert.equal(peer.ok, true, JSON.stringify(peer));
    assert.deepEqual(await related(), { project: 'acme--web', contract: 'search.v1', path: peer.path });
    assert.equal((await api.tool('read', { path: peer.path })).stale, null);
    writeFileSync(file, '## Vault\n- cross_project: false\n');
    assert.equal(await related(), undefined);
    assert.equal((await api.tool('read', { path: peer.path })).code, 'path_refused');
  } finally {
    await api.close();
    await web.close();
    a.cleanup();
    b.cleanup();
  }
});

test('existing findings can suggest prevention without migration or invented feedback', () => {
  const index = new Index();
  const notes = [1, 2, 3].map((i) => {
    const id = ulid();
    return toIndexed({
      path: 'projects/acme--repo/findings/' + id + '.md',
      ulid: id,
      frontmatter: { ...finding, project: 'acme--repo', type: 'finding', symptom: 'APP-' + i },
      body: '',
    });
  });
  index.rebuild(notes);
  assert.equal(index.brief('acme--repo', 'APP-1')[0]?.lesson?.other_tickets, 2);
  notes[1]!.status = 'superseded';
  index.rebuild(notes);
  assert.equal(index.brief('acme--repo', 'APP-1')[0]?.lesson, undefined);
});

test('lessons compare distinct single-ticket incidents and ignore ambiguous cases', async () => {
  const fx = makeFixture();
  const s = await startServer({ cwd: fx.proj, env: { MORGAN_VAULT_DATA: fx.data(), MORGAN_VAULT_REPO: fx.repo } });
  try {
    for (const [i, description] of [
      'Missing suggestions for archived inventory',
      'Detail screen displays another account',
      'Autocomplete shows yesterday prices',
      'Uncertain event',
    ].entries()) {
      const result = await s.tool('write', {
        ...write('finding', {
          ...finding,
          symptom: description,
          cause:
            'tenant cache identity ' + ['lost during pagination', 'discarded on import', 'missing from lookup', 'wrong'][i],
        }),
        body: i === 3 ? 'APP-4 APP-5' : 'See APP-' + (i + 1),
      });
      assert.equal(result.ok, true, JSON.stringify(result));
    }
    const query = { task: 'review repeated failures', mode: 'lessons' };
    const cases = (await s.tool('brief', query)).candidates as {
      tickets: number;
      examples: string[];
      shared_wording: number;
    }[];
    assert.equal(cases.length, 1);
    assert.equal(cases[0]!.tickets, 3);
    assert.equal(cases[0]!.shared_wording, 3);
    assert.equal(cases[0]!.examples.length, 3);
    assert.deepEqual((await s.tool('brief', { ...query, files: ['elsewhere.ts'] })).candidates, []);
  } finally {
    await s.close();
    fx.cleanup();
  }
});
