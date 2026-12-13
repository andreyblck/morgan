import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { Index, type IndexedNote } from '../src/index.js';
import { codeContext } from '../src/codeContext.js';
import { makeFixture, git } from './fixture.js';
import { startServer } from './rpc.js';

function note(id: string, fields: Partial<IndexedNote> = {}): IndexedNote {
  return {
    path: 'projects/acme--repo/findings/' + id + '.md',
    type: 'finding',
    project: 'acme--repo',
    status: 'active',
    created: '2026-12-01',
    author: '',
    sha: '',
    title: 'No match',
    cause: '',
    files: [],
    body: '',
    ...fields,
  };
}
function lookup(notes: IndexedNote[]) {
  const index = new Index();
  index.rebuild(notes);
  return (task: string, files: string[] = []) => index.brief('acme--repo', task, files);
}

test('error fingerprints ignore volatile numbers and prefer corroborated matches over incidental words', () => {
  const a = note('a', {
    body: 'TypeError: Cannot read properties of undefined 521\n at resolveBooking (a.ts:4:1)\n at BookingService.update (/tmp/private.ts:14:1)',
  });
  const b = note('b', { title: 'resolveBooking booking service update', body: 'TypeError: no value' });
  const c = note('c', { body: 'RangeError: another problem' });
  const find = lookup([a, b, c]);
  const hits = find(
    'TypeError: Cannot read properties of undefined 817\n at resolveBooking (changed.ts:99:2)\n at BookingService.update (moved.ts:1:2)',
  );
  assert.deepEqual(hits[0]?.signals, ['diagnostic']);
  assert.equal(hits[0]?.path, a.path);
  assert.doesNotMatch(JSON.stringify(hits), /private|521|817|changed.ts/);
  assert.deepEqual(lookup([a])('TypeError: Something entirely different'), []);
  assert.deepEqual(lookup([a])('RangeError: Cannot read properties of undefined 4'), []);
  assert.deepEqual(lookup([a])('TypeError: Cannot read properties of undefined 33')[0]?.signals, ['diagnostic']);
});

test('multilingual concepts require agreement, retain exact ticket priority and respect scope', () => {
  const a = note('a', { title: 'Tenant isolation violation caused by incomplete query key' });
  const other = note('b', { title: 'APP-44 query failure' });
  const find = lookup([a, other, note('c', { ...a, status: 'superseded' }), note('d', { ...a, project: 'foreign' })]);
  assert.deepEqual(
    find('После смены организации вижу чужие данные').map((x) => x.signals),
    [['concepts']],
  );
  assert.deepEqual(find('После смены организации'), []);
  assert.equal(find('APP-44 После смены организации вижу чужие данные')[0]?.path, other.path);
  assert.deepEqual(lookup([note('e', { title: 'Duplicate email notification' })])('письмо пришло дважды')[0]?.signals, [
    'concepts',
  ]);
});

test('ruled-out matches remain scoped to the open trail section without disclosing bodies', () => {
  const trail = note('trail', {
    type: 'trail',
    status: 'open',
    path: 'projects/acme--repo/trails/trail.md',
    body: '## Ruled out\n- Database connection pool (internal measurements)\n## Next\nQueue worker diagnostics',
  });
  const find = lookup([trail]);
  assert.deepEqual(find('database connection pool')[0]?.signals, ['ruled_out']);
  assert.deepEqual(find('queue worker diagnostics'), []);
  assert.deepEqual(find('database'), []);
  assert.deepEqual(lookup([{ ...trail, status: 'closed' }])('database connection pool'), []);
  assert.doesNotMatch(JSON.stringify(find('database connection pool')), /internal measurements/);
});

test('local traversal follows at most two import edges, ignores cycles, out-of-tree references and symlinks', async () => {
  const fx = makeFixture();
  try {
    const save = (f: string, data: string) => writeFileSync(join(fx.proj, f), data);
    save('page.ts', "import './client'; import '../outside'; import './linked';");
    save('client.ts', "export {load} from './model.js'; import './page';");
    save('model.ts', "import './hidden';");
    save('hidden.ts', '');
    writeFileSync(join(fx.dir, 'outside.ts'), '');
    symlinkSync(join(fx.dir, 'outside.ts'), join(fx.proj, 'linked.ts'));
    const code = await codeContext(fx.proj, ['page.ts', '../outside.ts', '/outside.ts'], false);
    assert.deepEqual(
      [...code.imports.values()],
      [
        ['page.ts', 'client.ts'],
        ['page.ts', 'client.ts', 'model.ts'],
      ],
    );
    assert.deepEqual(code.symbols, []);
  } finally {
    fx.cleanup();
  }
});

test('review ranks the changed symbol, explore follows imports and notes mode leaves code alone through MCP', async () => {
  const fx = makeFixture();
  const s = await startServer({ cwd: fx.proj, env: { MORGAN_VAULT_REPO: fx.repo, MORGAN_VAULT_DATA: fx.data() } });
  try {
    const edit = (num: number) =>
      writeFileSync(
        join(fx.proj, 'page.ts'),
        "import './client';\nexport function chooseRegion() {\n return " +
          num +
          ';\n}\nexport function parseAccount() { return 99; }\n',
      );
    edit(1);
    writeFileSync(join(fx.proj, 'client.ts'), 'export {}');
    git(['add', 'page.ts', 'client.ts'], fx.proj);
    git(['commit', '-qm', 'initial implementation'], fx.proj);
    edit(2);
    const add = (symptom: string, cause: string, file: string, body: string) =>
      s.tool('write', {
        type: 'finding',
        fields: { symptom, cause, files: [file], confidence: 'Confirmed', verify: ['npm', 'test'] },
        body,
      });
    const first = await add(
      'Region unavailable',
      'Missing region mapping',
      'page.ts',
      'Observed in chooseRegion. Private details.',
    );
    const peer = await add('Service delays', 'Slow serialization', 'client.ts', 'Only in client.');
    const last = await add('Account shown twice', 'Replayed response', 'page.ts', 'Observed in parseAccount.');
    for (const r of [first, peer, last]) assert.equal(r.ok, true, JSON.stringify(r));
    const ask = async (mode: string) =>
      (await s.tool('brief', { mode, task: 'investigate', files: ['page.ts'] })).results as {
        path: string;
        via?: string[];
        signals?: string[];
      }[];
    const reviewed = await ask('review');
    assert.equal(reviewed[0]?.path, first.path);
    assert.deepEqual(reviewed[0]?.signals, ['symbol']);
    assert.deepEqual(reviewed.find((x) => x.path === peer.path)?.via, ['page.ts', 'client.ts']);
    assert.doesNotMatch(JSON.stringify(reviewed), /chooseRegion|Private details|return 2/);
    assert.equal(
      (await ask('explore')).some((r) => r.signals?.includes('symbol')),
      false,
    );
    assert.equal(
      (await ask('notes')).some((r) => r.signals || r.via),
      false,
    );
    edit(1);
    assert.equal(
      (await ask('review')).some((r) => r.signals?.includes('symbol')),
      false,
    );
  } finally {
    await s.close();
    fx.cleanup();
  }
});

test('Russian exclusions and English code names can coexist in an open investigation', () => {
  const trail = note('ru', {
    type: 'trail', status: 'open', path: 'projects/acme--repo/trails/ru.md',
    body: '## Ruled out\nТаймаут очереди исключён после замера\n## Next\nПроверить обработчик',
  });
  const find = lookup([trail]);
  assert.deepEqual(find('таймаут очереди')[0]?.signals, ['ruled_out']);
  assert.deepEqual(find('таймаут обработчик'), []);
});

test('a generic class or one stack frame alone cannot establish a diagnostic match', () => {
  const find = lookup([note('error', {body:'TypeError: Cannot read value\n at resolveBooking()'})]);
  assert.deepEqual(find('TypeError'), []);
  assert.deepEqual(find('at resolveBooking()'), []);
  assert.deepEqual(find('TypeError at resolveBooking()')[0]?.signals, ['diagnostic']);
});

test('import traversal respects the file size bound and never follows package names', async () => {
  const fx = makeFixture();
  try {
    writeFileSync(join(fx.proj, 'large.ts'), "import './a';" + ' '.repeat(96 * 1024));
    writeFileSync(join(fx.proj, 'page.ts'), "import 'a';");
    writeFileSync(join(fx.proj, 'a.ts'), 'export {}');
    const code = await codeContext(fx.proj, ['large.ts', 'page.ts'], false);
    assert.equal(code.imports.size, 0);
  } finally {
    fx.cleanup();
  }
});
