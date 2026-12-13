import { mkdir, writeFile, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { cloneDir, type Config } from '../config.js';
import { listNotes } from '../findings.js';
import { checkTeamWrite } from '../gate/team.js';
import { runGate } from '../gate/index.js';
import { git } from '../git.js';
import { serializeNote, type Frontmatter } from '../notes.js';
import { loadVaultSettings } from '../projectContext.js';
import { Repo } from '../repo.js';
import { ownerAllowed, outOfScopeReason, resolveScopedProject } from '../project.js';
import { KINDS, NOTE_TYPES, type NoteType } from '../schema/index.js';
import { ulid, ULID_RE } from '../ulid.js';

export const writeInput = {
  type: z.enum(NOTE_TYPES),
  continues: z
    .string()
    .regex(ULID_RE)
    .optional()
    .describe(
      'Optional ULID returned by read for the exact open trail this handoff replaces or this finding resolves. The old trail will close.',
    ),
  fields: z
    .record(z.string(), z.unknown())
    .describe(
      'finding: symptom, cause, confidence="Confirmed", verify as argv (e.g. ["npm","test"]), files; optional fix_sha, aliases, prevention, supersedes. ' +
        'trail: goal, files; optional status (open or closed), closed_by. decision: topic, choice, reason, alternative, source, revisit, files; optional review_on (YYYY-MM-DD), aliases, link {contract,project}, supersedes. ' +
        'feedback: target ULID, ticket, outcome (helped/recurred/contradicted/stale), evidence; optional supersedes. Paths are repo-relative.',
    ),
  body: z.string().describe('Markdown. Trail requires these headings on separate lines: ' + KINDS.trail.sections.join(', ')),
};

type WriteError = { ok: false; code: string; detail: string; existing?: string };

export type WriteResult = { ok: true; path: string; ulid: string; closed_trail?: string } | WriteError;

const refuse = (code: string, detail: string, existing?: string): WriteError =>
  existing === undefined ? { ok: false, code, detail } : { ok: false, code, detail, existing };
const exists = (p: string) =>
  access(p).then(
    () => true,
    () => false,
  );

function slugOf(text: string): string {
  const s = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
  return s || 'note';
}

async function projectHead(projectDir: string): Promise<{ sha: string | null; branch: string | null }> {
  const sha = await git(['rev-parse', '--verify', '--quiet', 'HEAD'], projectDir);
  const branch = await git(['rev-parse', '--abbrev-ref', 'HEAD'], projectDir);
  return { sha: sha.ok ? sha.stdout.trim() : null, branch: branch.ok ? branch.stdout.trim() : null };
}

async function projectAuthor(projectDir: string): Promise<{ name: string; email: string }> {
  const name = await git(['config', 'user.name'], projectDir);
  const email = await git(['config', 'user.email'], projectDir);
  return { name: name.stdout.trim() || 'unknown', email: email.stdout.trim() || 'unknown' };
}

function checkSections(body: string, sections: readonly string[]): string | null {
  const lines = new Set(body.split('\n').map((l) => l.trimEnd()));
  for (const s of sections) if (!lines.has(s)) return `missing section "${s}"`;
  return null;
}

/** Schema refusals, in the order a reader would want to hear them. */
function schemaRefusal(type: NoteType, fields: Record<string, unknown>): WriteError | null {
  const kind = KINDS[type];
  for (const f of kind.serverFields) if (f in fields) return refuse('field_not_writable', `"${f}" is set by the server`);
  if (type === 'finding' && 'confidence' in fields && fields.confidence !== 'Confirmed') {
    return refuse(
      'confidence_not_confirmed',
      `a finding needs confidence "Confirmed"; got ${JSON.stringify(fields.confidence)}`,
    );
  }
  const parsed = kind.fields.safeParse(fields);
  if (parsed.success) return null;
  const issue = parsed.error.issues[0]!;
  if (issue.code === 'unrecognized_keys')
    return refuse('unknown_field', `unknown field(s): ${(issue as { keys: string[] }).keys.join(', ')}`);
  if (issue.path[0] === 'verify' && issue.path.length > 1)
    return refuse('verify_not_argv', `verify[${String(issue.path[1])}]: ${issue.message}`);
  return refuse('schema_error', `${issue.path.join('.') || '(root)'}: ${issue.message}`);
}

export async function writeNote(
  cfg: Config,
  input: z.infer<z.ZodObject<typeof writeInput>>,
  sharedRepo?: Repo,
): Promise<WriteResult> {
  if (cfg.repo === null) return refuse('not_configured', 'MORGAN_VAULT_REPO is empty');
  const kind = KINDS[input.type];
  if (input.continues && !['finding', 'trail'].includes(input.type))
    return refuse('schema_error', 'Only a finding or trail can continue a trail.');

  const schemaError = schemaRefusal(input.type, input.fields);
  if (schemaError) {
    const hint =
      input.type === 'finding'
        ? 'Use symptom, cause, confidence="Confirmed", verify as an argv array without shell operators, files. Optional: fix_sha, supersedes.'
        : input.type === 'trail'
          ? 'Use goal and files. Optional: status, closed_by.'
          : input.type === 'decision'
            ? 'Use topic, choice, reason, alternative, source, revisit and files.'
            : 'Use target, ticket, outcome and evidence.';
    return { ...schemaError, detail: schemaError.detail + '. ' + hint };
  }
  const fields = kind.fields.parse(input.fields) as Record<string, unknown>;
  const sectionError = checkSections(input.body, kind.sections);
  if (sectionError) return refuse('schema_error', sectionError + '. Required headings: ' + kind.sections.join(', '));

  const author = await projectAuthor(cfg.projectDir);
  const settings = await loadVaultSettings(cfg.projectDir);
  const refusal = await runGate({
    text: serializeNote(fields, input.body),
    body: input.body,
    projectDir: cfg.projectDir,
    gitUserName: author.name === 'unknown' ? null : author.name,
    deny: settings.deny,
  });
  if (refusal) return refuse(refusal.code, refusal.detail);

  const { project, reason } = await resolveScopedProject(cfg);
  if (!project) return refuse('project_unknown', reason ?? 'no project');
  // A project outside this vault's owners behaves as no vault: nothing is written there.
  if (!ownerAllowed(cfg, project)) return refuse('not_configured', outOfScopeReason(cfg, project));

  const repo = sharedRepo ?? new Repo(cloneDir({ ...cfg, repo: cfg.repo }), cfg.repo);
  const cloneError = await repo.ensure();
  if (cloneError) return refuse('not_ready', cloneError);

  const id = ulid();
  const head = await projectHead(cfg.projectDir);
  const created = new Date().toISOString();

  const frontmatter: Frontmatter = {
    type: input.type,
    project: project.slug,
    author: `${author.name} <${author.email}>`,
    created,
    sha: head.sha,
    branch: head.branch,
    ...fields,
    ...(input.continues ? { continues: input.continues } : {}),
    ...(input.type !== 'trail' ? { status: 'active' } : {}),
  };
  const notePath = `projects/${project.slug}/${kind.dir}/${id}-${slugOf(String(fields[kind.slugFrom] ?? ''))}.md`;
  const projectPath = `projects/${project.slug}/project.md`;

  const paths = [notePath];
  let closedTrail: string | undefined;
  const result = await repo.commitAndPush({
    paths,
    message: `vault: ${input.type} ${id} (${project.slug})`,
    author,
    write: async () => {
      const superseded = await checkTeamWrite(repo.clone, project.slug, input.type, fields);
      if (superseded && 'ok' in superseded) return superseded;
      // Resolve inside the clone lock after the pull. A stale client must not
      // retire a newer handoff, or append a second successor to a closed one.
      if (input.continues) {
        const trails = await listNotes(repo.clone, project.slug, 'trails');
        const prior = trails.find((n) => n.ulid === input.continues);
        if (
          !prior ||
          prior.frontmatter.type !== 'trail' ||
          prior.frontmatter.project !== project.slug ||
          prior.frontmatter.status !== 'open'
        ) {
          return {
            ok: false,
            code: 'trail_not_open',
            detail: 'No matching open trail in this project. Refresh the task brief before continuing.',
          };
        }
        closedTrail = prior.path;
        await writeFile(
          join(repo.clone, prior.path),
          serializeNote(
            {
              ...prior.frontmatter,
              status: 'closed',
              closed_by: id,
            },
            prior.body,
          ),
        );
        paths.push(prior.path);
      }
      // Files that only exist on a first write are the server's own too. Their content is
      // the same whichever clone writes them first, so two first writes rebase cleanly.
      if (!(await exists(join(repo.clone, projectPath)))) {
        await mkdir(join(repo.clone, dirname(projectPath)), { recursive: true });
        await writeFile(
          join(repo.clone, projectPath),
          serializeNote({ slug: project.slug, remotes: project.remote ? [project.remote] : [] }, `# ${project.slug}\n`),
        );
        paths.push(projectPath);
      }
      if (!(await exists(join(repo.clone, '.gitignore')))) {
        await writeFile(join(repo.clone, '.gitignore'), '.obsidian/\n');
        paths.push('.gitignore');
      }
      if (superseded) {
        await writeFile(
          join(repo.clone, superseded.path),
          serializeNote({ ...superseded.frontmatter, status: 'superseded', superseded_by: id }, superseded.body),
        );
        paths.push(superseded.path);
      }
      await mkdir(join(repo.clone, dirname(notePath)), { recursive: true });
      await writeFile(join(repo.clone, notePath), serializeNote(frontmatter, input.body));
    },
  });
  if (!result.ok) return refuse(result.code, result.detail, result.existing);
  return { ok: true, path: notePath, ulid: id, ...(closedTrail ? { closed_trail: closedTrail } : {}) };
}
