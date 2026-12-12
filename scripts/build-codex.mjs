// Generate the portable skill files from the same sources Claude Code loads.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'plugin');
const target = join(root, 'codex-plugin');
const read = path => readFileSync(join(source, path), 'utf8');
const markdown = dir => readdirSync(join(source, dir)).filter(f => f.endsWith('.md')).sort();
const commands = markdown('commands').map(f => f.slice(0, -3));
const roles = markdown('agents');
const { name, version, author, license } = JSON.parse(read('.claude-plugin/plugin.json'));
const files = new Map();
files.set('.codex-plugin/plugin.json', JSON.stringify({
  name, version, author, license,
  description: 'Morgan engineering workflows for Codex. Scope, build, verify, investigate and hand off work.',
  skills: './skills/',
  interface: { displayName: 'Morgan', shortDescription: 'Plan, build and verify engineering work' },
}, null, 2) + '\n');

// Match command mentions, never paths such as .camp/scope.md.
const mention = new RegExp('(^|[\\s`(])/(?:' + commands.join('|') + ')\\b', 'gm');
function adapt(text) {
  return text.replace(mention, match => match.replace('/', '$morgan:'))
    .replace('| Claude Code | `CLAUDE.md` | Project context |\n', '')
    .replaceAll('CLAUDE.md', 'AGENTS.md')
    .replace("Claude Code's skill loader prefers project-level files over plugin-level. Your project version overrides this stub.",
      'Morgan reads this project file explicitly. The shared Vault server also reads its Vault section here.')
    .replaceAll('Claude Code', 'Codex')
    .replaceAll('use the AskUserQuestion tool to ask', 'ask the user')
    .replaceAll('`$ARGUMENTS`', 'the supplied input')
    .replaceAll('`mcp__plugin_morgan_vault__*`', 'from the `morgan-vault` MCP server')
    .replaceAll('tools named from', 'tools from').replaceAll('Tools named from', 'Tools from')
    .replace('tools named\nfrom', 'tools\nfrom')
    .replace(/ \(tools matching `mcp__[^\x60]+`(?: are available)?\)/g, '')
    .replace('tool names matching the shape `mcp__<something>__*` where\n   the something names a tracker and the verbs look like issue operations', 'connected trackers with issue operations')
    .replace('The plugin shipped its server.', 'Use the configured server.')
    .replace(/Writing is autonomous too\.[\s\S]*?\n---/, 'Write only with authorization to share the note. Otherwise keep it local and report that.\n\n---')
    .replace(/- \*\*Never block the run to write[\s\S]*?(?=- \*\*Never write about)/, '- Report the fields and path after an authorized write.\n')
    .replace("written on the agent's own", 'written with authorization')
    .replace(/on your own so another developer[\s\S]*?the server is the gate\./, 'only if authorized to share it with the team.')
    .replace(/on your own, without pausing for permission:.*?work lost\./, 'only if authorized to share it with the team.');
}

function skill(id, description, body) {
  files.set(`skills/${id}/SKILL.md`, `---\nname: ${id}\ndescription: ${JSON.stringify(description)}\n---\n\n${body.trim()}\n`);
}
function parse(path) {
  const match = read(path).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) throw Error('Missing frontmatter in ' + path);
  return { header: match[1], body: adapt(match[2]) };
}

const guide = `## Codex integration

Use the user's language. On a direct workflow request, skip the welcome banner and recover only relevant state. Ask for missing input only when the request and project context leave it unresolved.

Resolve references and templates relative to this Morgan base skill. Read the project's .claude/skills/morgan/references/project-context.md when present. This path is shared with Vault. Preserve existing AGENTS.md instructions and unrelated edits during handoff. If AGENTS.md is missing, consult CLAUDE.md for existing project state without changing it.

Use available Codex tools and respect the user's authorization for external writes, commits, deployments and delegation. If delegation is unavailable or disallowed, apply the selected role locally and disclose any missing independent review. Never claim parallel execution in that case. For a requested fleet, report unavailable parallelism before claiming issues.

Role briefs are read-only reviews under roles/ in this skill. Give the reviewer the absolute path to its role file to read before work. Embed the role if it cannot read that path. Read the role yourself for local review. Available files are ${roles.join(', ')}.`;

const base = parse('skills/morgan/SKILL.md').body
  .replace('When a session starts:', 'Only when the user explicitly starts Morgan without a workflow:')
  .replace("If AGENTS.md doesn't exist, ask", "If project state and the user’s goal are both missing, ask")
  .replace('If not, ask the user.', 'Otherwise follow the current request, or ask if none was given.');
skill('morgan', 'Start a Morgan session, recover parked work or explain the Morgan development cycle when requested.', guide + '\n' + base);

for (const dir of ['references', 'references/frontend', 'templates']) {
  for (const file of markdown('skills/morgan/' + dir)) {
    const path = `skills/morgan/${dir}/${file}`;
    files.set(path, adapt(read(path)).replace(/1 skill · \d+ commands · \d+ agents/, `${commands.length + 1} skills · ${roles.length} roles`)
      .replace('1 server', 'optional Vault server'));
  }
}
files.set('skills/morgan/camp-index.mjs', read('skills/morgan/camp-index.mjs'));
for (const file of roles) {
  files.set('skills/morgan/roles/' + file, parse('agents/' + file).body.trimStart());
}
for (const command of commands) {
  const { header, body } = parse('commands/' + command + '.md');
  const description = header.match(/^description: (.+)$/m)[1];
  const hint = JSON.parse(header.match(/^argument-hint: (.+)$/m)[1]);
  skill(command, 'Morgan workflow. ' + adapt(description), body
    .replace('Load the `morgan` skill.', 'Read [Morgan](../morgan/SKILL.md) in workflow mode. Resolve all references/ and templates/ paths below from that file’s directory.')
    .replace('$ARGUMENTS', `Use the user's request after the skill name as input. Expected input is \`${hint}\`.`));
}

for (const [path, content] of files) {
  const dest = join(target, path);
  if (process.argv.includes('--check')) {
    if (readFileSync(dest, 'utf8') !== content) throw Error('Stale Codex file: ' + path);
  } else {
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, content);
  }
}
for (const path of readdirSync(target, { recursive: true })) {
  if (path.endsWith('.md') && !files.has(path)) throw Error('Unexpected Codex file: ' + path);
}
console.log(`Morgan ${version} — ${commands.length + 1} skills, ${roles.length} roles`);
