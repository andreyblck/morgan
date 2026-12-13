# vault — the server behind `mcp__plugin_morgan_vault__*`

Source of the MCP server the plugin ships. The built file is `plugin/vault/server.mjs`; it is
committed, so an installed plugin needs no `npm install`. Edit here, rebuild, commit both.

```bash
cd vault
npm install --ignore-scripts
npm run check        # typecheck, tests, rebuild the bundle, fail if the committed bundle is stale
```

Tests talk to the server the way Claude Code does: JSON-RPC over stdio (`test/rpc.ts`), against
a bare git repo in a temp dir. Nothing in `src/` is imported by a test directly except pure functions.

Runtime: Node ≥ 22.5. Configuration is two environment variables, both optional:

| Variable | Meaning |
|---|---|
| `MORGAN_VAULT_REPO` | git URL or path of the team vault. Empty → every tool answers `not_configured`. |
| `MORGAN_VAULT_DATA` | where the clone, index and log live. Default: `$CLAUDE_PLUGIN_DATA`. |

## Task context and handoffs

`brief` is a project-scoped read. Example input
```json
{"task":"APP-42 stale search results","files":["src/search.ts"],"limit":2}
```
The in-memory index uses exact ticket IDs (including body mentions), exact relative paths and terms from titles, causes and code identifiers. Rarer words count more within each project. It skips closed and superseded notes. For phrases or full text use `search`. Run `read` for provenance, freshness and the original evidence. No embeddings, API calls to a model or extra persistent index are required.

To continue a specific open trail, supply its `read.ulid` in the top-level `continues` field of the next `write`. After syncing, the server checks the ID and open state under the clone lock and commits the new note and the old trail’s `closed_by` link together. On `trail_not_open` refresh and read the current handoff. Existing notes require no migration.

The bundled `session.mjs` emits a fixed reminder for Claude Code in matching projects. It never clones the vault or reads a note. The MCP server and the hook are built together.

To compare issue-key lookup on an existing checkout, run `node --import tsx evaluate-brief.mjs /path/to/local/clone APP` inside `vault/`. The script reads local Markdown, makes no network requests and prints aggregate counts. A hit means the note mentions the exact issue ID. This measures retrieval by ID, not semantic accuracy or model token usage.

### Hybrid search

Use the existing `brief` tool once. Each ordinary hit combines ticket IDs, exact paths, local word frequencies, feedback and the available signals below. Ticket priority is preserved. A match may include `signals` explaining the extra evidence. The limit remains three notes. For exhaustive body text and quoted phrases use `search`.

| Signal | What it means |
| --- | --- |
| `diagnostic` | Matching error class/code with a matching frame or normalized message, two named frames, or message plus frame. Provide a sanitized snippet such as `TypeError: Cannot read properties of undefined at resolveBooking()`. Omit paths, raw logs and customer data. |
| `concepts` | At least two shared concepts from a small English/Russian dictionary, for example tenant and isolation. Team aliases are searchable too. Vocabulary outside the dictionary relies on lexical matches. No downloaded model or embedding service. |
| `ruled_out` | Two distinctive terms from the Ruled out section of an open trail. Read the evidence and compare the setup before relying on an exclusion. |
| `import` | An explore or review request reached a noted file through relative JS/TS imports. The `via` chain starts at a supplied path. |
| `symbol` | Review found a nearby declaration in a tracked change against HEAD and that identifier occurred in a note. An approximate match can refer to a different scope. |

```json
{"task":"APP-42 stale results","mode":"review","files":["src/search.ts"]}
```

Explore and review read code only when given files. They inspect up to eight starting paths, two import edges, sixteen graph nodes and 48 resolution attempts. Local text reads skip files over 96 KiB and links. Relative imports are syntax hints. Aliases, dynamic expressions, generated code and runtime call graphs can be missed. Review uses up to twelve candidate declaration names. Untracked files have no HEAD diff. The response adds signal names and matching paths without returning local code or patches. Notes mode skips Git and source inspection.

### Vault history

Use one mode per task in `brief`. The first four modes keep the same project-scoped note results.

| Mode | Additional result |
| --- | --- |
| `recall` (default) | For an issue key, up to two recent matching commits per key (two keys maximum), with sample paths. A subject mention cannot establish a fix or a release. |
| `explore` | Up to three source paths ranked by past titles, path words and co-changes. Give it a known source path in `files` for better results. |
| `review` | With known source paths, at most one test suggestion with repeated co-change evidence. Check relevance and coverage manually. |
| `notes` | Skip Git history. |
| `lessons` | Return up to three groups of prior incidents for the supplied files or the project. Skips Git history and ordinary hits. |

Vault history uses the local origin default branch, then origin/main, origin/master or HEAD. HEAD can contain unpublished work. Check `history.against`. The additional index stays in process memory and expires when the ref or Vault generation changes. No project fetch, model call or Vault write is needed to build it. Normal Vault sync still applies. It samples up to 2,400 non-merge changes with added or modified files, keeps small changes (up to 12 recognized code/test paths), and filters against the base tree. Shallow history, renames, unsupported languages and stale refs limit recall. Only a supported match adds a Vault history field. Git subjects and diffs are never returned by Vault history.

To replay two local repositories with a historical Vault checkout, run from this directory

```sh
node --import tsx evaluate-history.mjs /path/to/vault APP 2026-11-01 2026-12-01 /path/to/api /path/to/web
```

Use UTC dates, end exclusive. The replay reads current origin/main ancestry by committer date and a prior Vault snapshot. It takes the first eligible single-key change per project and ticket, excluding known keys. It compares up to three source paths against files changed in that commit. The peer task reveals one deterministic source file and excludes it from hits. The masked task removes filename words from the query. Review receives up to eight changed sources. Output is aggregate only. Commit subjects are hindsight proxies for prompts. Reachability at the time, causal correctness, test coverage, token costs and time saved cannot be inferred.

### Team memory

The same `write` tool publishes notes to the team's Git repository. Only the lead shares evidence under the team's authorization. Existing findings and trails need no migration. The additional data is optional.

A decision records a concrete trade-off. Keep a stable lowercase topic per project. The source and review condition are required. A review date is optional.

```json
{
  "type": "decision",
  "fields": {
    "topic": "search/cache",
    "choice": "Include tenant and locale in the cache key",
    "reason": "Results differ for the same query across tenants",
    "alternative": "One global result cache",
    "source": "APP-142",
    "revisit": "When each tenant has a separate index",
    "files": ["src/search.ts"],
    "aliases": ["поисковый кеш"],
    "link": {"contract": "search.v1", "project": "acme--web"}
  },
  "body": "The index is shared across tenants."
}
```

- Set `review_on` to a UTC date like `2027-04-01` to flag a review in `brief`. The record remains readable. A different choice on the same topic should reference the active note's `read.ulid` in `fields.supersedes`. Corrections preserve the previous record.
- Optional `aliases` on decisions and findings let a team supply up to six translations or domain names. They participate in the local word search in `brief`. A finding may also include a specific `prevention` suggestion.
- A related contract appears in `brief` only with `cross_project: true`, reciprocal decisions, the same contract key and matching owner slug prefixes. The other side in this example would point back at `acme--api`. Enabling cross-project access also broadens explicit search and read across the shared Vault. Use one Vault per confidentiality boundary. Check peer code in its own checkout.

To record a concrete observation, replace the example target with the ULID returned by `read`.

```json
{
  "type": "feedback",
  "fields": {
    "target": "01ARZ3NDEKTSV4RRFFQ69G5FAV",
    "ticket": "APP-187",
    "outcome": "helped",
    "evidence": "A two-tenant test reproduced the cache collision."
  },
  "body": "The previous reproduction identified the missing tenant dimension."
}
```

Feedback targets an active local finding or decision. Use `recurred` only for the same confirmed failure on another ticket. Use `stale` or `contradicted` for evidence requiring review. Positive outcomes give a small capped ranking boost. A warning takes precedence and suppresses the target's lesson. Use `supersedes` for corrections to the same ticket and target. Explicitly filter `search` or `recent` by `type: feedback` to list these records.

For prevention, a finding can surface a lesson when two other distinct tickets recur via feedback or matching cause text and an overlapping file. For broader exploration use `brief` with `{"task":"review recurring incidents","mode":"lessons","files":["src/search.ts"]}`. This compares at least three distinct single-ticket findings per file. `shared_wording` counts tickets with a common three-word fragment. Compare the linked examples before drawing conclusions. The server never promotes a suggestion to a project rule.

### Optional local pilot

Use `node trial.mjs assign acme--api APP-187` from this directory to assign a stable arm per project and ticket. In the notes arm use `mode: notes`. In the history arm use regular recall, explore or review. Keep the assignment across sessions. The helper does not change the MCP server or collect telemetry.

With team consent, keep one JSON line per project and ticket outside the repo. Record active minutes to the first verified code location (`null` if none), total tokens across all agents, and observed outcomes. Use `bug`, `feature` or `review` as the kind.

```json
{"project":"acme--api","ticket":"APP-187","kind":"bug","minutes":9,"tokens":3200,"false_lead":false,"reopened":false,"peer_help":true}
```

Run `node trial.mjs report /path/to/local.jsonl` for aggregate counts and medians by project, kind and arm. Check unverified tasks and reopenings alongside speed. Duplicate tasks are rejected. No service runs in the background.

The contract the plugin follows is `plugin/skills/morgan/references/vault.md`.
