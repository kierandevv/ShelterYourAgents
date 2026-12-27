// Turns a raw tool call into something the vault can show: which room it
// belongs to (kind) and a short plain description (detail).
//
// kinds: think, edit, read, run, test, web, plan, wait

const base = (p) => String(p || '').replace(/[\\/]+$/, '').split(/[\\/]/).pop();

export function clip(s, n = 140) {
  s = String(s ?? '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

// The vault often ends up in screenshots, so obvious secrets are masked.
export function redact(s) {
  return String(s ?? '')
    .replace(/\b(sk|pk|ghp|gho|ghs|github_pat|xox[abpr]|AIza|AKIA)[-_A-Za-z0-9]{12,}/g, '$1•••')
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, '$1 •••')
    .replace(/((?:api[_-]?key|token|secret|password|passwd|pwd)["']?\s*[=:]\s*["']?)[^\s"'&]{4,}/gi, '$1•••');
}

const TEST = /\b(npm (run )?(test|lint|typecheck)|pytest|jest|vitest|playwright|tsc|eslint|mypy|ruff|clippy|ctest|(cargo|go|dotnet|node --?)\s*test|RunTests|Automation)\b/i;
const WEB = /\b(curl|wget|Invoke-WebRequest|Invoke-RestMethod|iwr)\b/i;
const READ = /^(cat|ls|dir|grep|rg|find|head|tail|sed -n|wc|tree|stat|type|Get-Content|Get-ChildItem|Select-String|gc|gci|git (log|diff|status|show|blame))\b/i;

const EDIT = /\b(Set-Content|Add-Content|WriteAllText|sed -i|perl -pi)\b/i;
const FILE = /([\w.-]+\.(?:[cm]?[jt]sx?|json[lc]?|md|txt|log|csv|ya?ml|toml|ini|cfg|env|xml|html?|s?css|svg|png|jpe?g|webp|gif|py|rb|php|go|rs|java|kt|swift|cs|c|cc|cpp|h|hpp|lua|gd|sh|ps1|bat|cmd|sql|db|wgsl|glsl|hlsl|usf|uasset|umap|uproject|vue|svelte|xlsx|docx|pdf))\b/i;

export function classifyCommand(cmd, label) {
  // Text fed into a command (heredocs) says nothing about what the command does.
  const src = String(cmd || '').replace(/<<-?\s*(['"]?)(\w+)\1[\s\S]*?\n\s*\2(?=\n|$)/g, '');
  const lines = src.split(/\r?\n/).map((l) => l.trim());
  let first = lines.find((l) => l && !/^(#|@['"]$)/.test(l)) || '';
  first = first.replace(/^(cd|Set-Location)\s+("[^"]*"|'[^']*'|[^\s;&]+)\s*(;|&&)?\s*/i, '');
  first ||= lines.filter(Boolean)[1] || '';
  const kind = TEST.test(src) ? 'test' : EDIT.test(src) ? 'edit' : READ.test(first) ? 'read' : WEB.test(first) ? 'web' : 'run';
  const file = src.match(FILE)?.[1];
  const said = label || (file && kind === 'edit' ? `Editing ${file}` : file && kind === 'read' ? `Reading ${file}` : first);
  return { kind, detail: clip(said || 'Running a script') };
}

// Tools that run a command line
export const SHELL = /^(Bash|PowerShell|run_command|shell|local_shell|exec_command)$/i;

export function classifyTool(name, input = {}) {
  const n = String(name || '');
  const i = input && typeof input === 'object' ? input : {};
  const short = n.replace(/^mcp__/, '').replace(/__/g, ': ').replace(/_/g, ' ');
  const file = base(i.file_path || i.path || i.Path || i.notebook_path || i.TargetFile || i.AbsolutePath || i.File || i.DirectoryPath || i.SearchPath);

  if (/^(AskUserQuestion|request_user_input|ask_custom_permission|ask_question)$/.test(n))
    return { kind: 'wait', detail: clip(i.questions?.[0]?.question || i.question || 'Has a question for you') };
  if (n === 'ExitPlanMode') return { kind: 'wait', detail: 'Has a plan for you to approve' };

  if (SHELL.test(n)) {
    const c = i.command ?? i.cmd ?? i.CommandLine;
    return classifyCommand(Array.isArray(c) ? c.join(' ') : c, i.description || i.toolSummary);
  }
  if (/^(Edit|MultiEdit|Write|NotebookEdit|apply_patch|write_to_file|write_file|edit_file|replace_file_content|multi_replace_file_content|generate_image)$/.test(n))
    return { kind: 'edit', detail: file ? `Editing ${file}` : clip(i.toolSummary || 'Editing files') };
  if (/^(Read|read_file|view_file|view_image|list_dir|LS|NotebookRead)$/.test(n) || /^view_/.test(n))
    return { kind: 'read', detail: file ? `Reading ${file}` : clip(i.toolSummary || 'Reading files') };
  if (/^(Grep|Glob|ToolSearch|grep_search|find_by_name|codebase_search)$/.test(n))
    return { kind: 'read', detail: clip(i.toolSummary || `Searching ${i.pattern || i.query || i.Query || 'files'}`) };
  if (/web|browser|chrome|fetch|url|navigate|computer/i.test(n))
    return { kind: 'web', detail: clip(i.toolSummary || i.intention || i.query || i.url || i.Url || short) };
  if (/^(Agent|Task|Workflow|SendMessage|spawn_agent|invoke_subagent|send_message|browser_subagent)$/.test(n))
    return { kind: 'plan', detail: clip(`Delegating: ${i.description || i.TaskName || 'subtask'}`) };
  if (/plan|todo|task|steps|focus|wrap_up|goal|skill|schedule|session/i.test(n))
    return { kind: 'plan', detail: clip(i.toolSummary || i.focus || i.intro || i.recap || 'Updating the plan') };
  return { kind: 'plan', detail: clip(i.toolSummary || i.description || short || 'Using a tool') };
}
