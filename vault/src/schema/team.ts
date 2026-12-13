import { z } from 'zod';
import { ULID_RE } from '../ulid.js';
import { projectFile } from './trail.js';

const line = z
  .string()
  .trim()
  .min(1)
  .max(300)
  .regex(/^[^\r\n]+$/);
const key = z.string().regex(/^[a-z0-9][a-z0-9._/-]{1,79}$/);
const id = z.string().regex(ULID_RE);
export const vocabulary = z.array(line.max(60)).max(6).optional();

export const decisionFields = z
  .object({
    topic: key,
    choice: line,
    reason: line,
    alternative: line,
    source: line,
    revisit: line,
    review_on: z.string().date().optional(),
    files: z.array(projectFile).min(1).max(20),
    aliases: vocabulary,
    link: z
      .object({
        contract: key,
        project: z
          .string()
          .regex(/^[a-z0-9-]+--[a-z0-9-]+$/)
          .max(150),
      })
      .strict()
      .optional(),
    supersedes: id.optional(),
  })
  .strict();

export const feedbackFields = z
  .object({
    target: id,
    ticket: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z][A-Z0-9]{1,15}-\d{1,12}$/),
    outcome: z.enum(['helped', 'recurred', 'contradicted', 'stale']),
    evidence: line.min(8),
    supersedes: id.optional(),
  })
  .strict();
