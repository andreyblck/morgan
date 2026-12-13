// Local pilot helper. Assignment is stable across machines. Never reads prompts or project files.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { z } from 'zod';

const key = z.object({ project: z.string().regex(/^[a-z0-9-]+$/), ticket: z.string().regex(/^[A-Z][A-Z0-9]+-\d+$/) });
const row = key
  .extend({
    kind: z.enum(['bug', 'feature', 'review']),
    minutes: z.number().nonnegative().nullable(),
    tokens: z.number().int().nonnegative(),
    false_lead: z.boolean(),
    reopened: z.boolean(),
    peer_help: z.boolean(),
  })
  .strict();
const id = ({ project, ticket }) => project + '/' + ticket;
const arm = (entry) =>
  createHash('sha256')
    .update('vault-pilot-1/' + id(entry))
    .digest()[0] % 2
    ? 'history'
    : 'notes';
const median = (values) => {
  if (!values.length) return null;
  values.sort((a, b) => a - b);
  const i = Math.floor(values.length / 2);
  return values.length % 2 ? values[i] : (values[i - 1] + values[i]) / 2;
};
const [, , action, a, b] = process.argv;
if (action === 'assign') {
  console.log(arm(key.parse({ project: a, ticket: b?.toUpperCase() })));
} else if (action === 'report' && a) {
  const seen = new Set(),
    groups = new Map();
  for (const line of readFileSync(a, 'utf8')
    .split(/\r?\n/)
    .filter((s) => s.trim())) {
    const entry = row.parse(JSON.parse(line));
    if (seen.has(id(entry))) throw Error('Duplicate project/ticket. Combine all sessions first.');
    seen.add(id(entry));
    const group = entry.project + '/' + entry.kind + '/' + arm(entry);
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(entry);
  }
  const summary = {};
  for (const [group, entries] of groups) {
    const minutes = entries.map((e) => e.minutes).filter((m) => m !== null);
    summary[group] = {
      tasks: entries.length,
      unverified: entries.length - minutes.length,
      median_verified_minutes: median(minutes),
      median_tokens: median(entries.map((e) => e.tokens)),
      total_tokens: entries.reduce((s, e) => s + e.tokens, 0),
      false_leads: entries.filter((e) => e.false_lead).length,
      reopened: entries.filter((e) => e.reopened).length,
      peer_help: entries.filter((e) => e.peer_help).length,
    };
  }
  console.log(JSON.stringify(summary, null, 2));
} else throw Error('Usage: node trial.mjs assign PROJECT TICKET | report FILE.jsonl');
