import { listNotes, type StoredNote } from '../findings.js';
import type { RepoError } from '../repo.js';
import { KINDS, type NoteType } from '../schema/index.js';
import { findDuplicate } from './dedup.js';

const invalid = (detail: string): RepoError => ({ ok: false, code: 'schema_error', detail });

// Run after pull under the clone lock, before mutating any files.
export async function checkTeamWrite(
  clone: string,
  project: string,
  type: NoteType,
  fields: Record<string, unknown>,
): Promise<StoredNote | null | RepoError> {
  if (type === 'trail') return null;
  const active = async (kind: NoteType) =>
    (await listNotes(clone, project, KINDS[kind].dir)).filter(
      (n) => n.frontmatter.project === project && n.frontmatter.type === kind && n.frontmatter.status === 'active',
    );
  const notes = await active(type);
  const id = typeof fields.supersedes === 'string' ? fields.supersedes : null;
  const previous = notes.find((n) => n.ulid === id) ?? null;
  if (id && !previous) return invalid('supersedes: expected an active ' + type + ' in this project');
  if (type === 'finding') {
    const dup = findDuplicate(fields as { symptom: string; cause: string }, notes, id);
    if (dup) return { ok: false, code: 'duplicate', existing: dup.existing, detail: dup.detail };
    return previous;
  }
  if (type === 'feedback') {
    const finding = (await active('finding')).find((n) => n.ulid === fields.target);
    if (!finding && (fields.outcome === 'recurred' || !(await active('decision')).some((n) => n.ulid === fields.target)))
      return invalid('target: expected an active local finding or decision. Only findings can recur.');
    if (
      finding &&
      fields.outcome === 'recurred' &&
      [finding.frontmatter.symptom, finding.frontmatter.cause, finding.body]
        .join(' ')
        .toUpperCase()
        .match(/\b[A-Z][A-Z0-9]+-\d+\b/g)
        ?.includes(String(fields.ticket))
    )
      return invalid('Use a different ticket for a recurrence.');
  }
  const same = (n: StoredNote) =>
    type === 'decision'
      ? n.frontmatter.topic === fields.topic
      : n.frontmatter.target === fields.target && n.frontmatter.ticket === fields.ticket;
  if (previous && !same(previous)) return invalid('supersedes must keep the same topic or target and ticket');
  const duplicate = notes.find((n) => n.ulid !== id && same(n));
  if (duplicate && !previous)
    return {
      ok: false,
      code: 'duplicate',
      detail: 'Read the current record and use supersedes for a correction.',
      existing: duplicate.path,
    };
  return previous;
}
