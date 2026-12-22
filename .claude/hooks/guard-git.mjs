/** Stops Claude from skipping the commit gate. It runs before each Bash command. Exit code 2 refuses the command. */
import { readFileSync } from 'node:fs';

const { tool_input } = JSON.parse(readFileSync(0, 'utf8'));
const command = tool_input?.command;
if (typeof command !== 'string') throw new Error('No command in the hook input');

const refuse = (reason) => {
  console.error(`Refused: ${reason} Run "npm run qa" and fix what it finds.`);
  process.exit(2);
};
// Text such as a commit message can name a flag. Only a quoted part that is a flag by itself still counts.
const bare = command
  .replace(/\\\n/g, ' ')
  .replace(/(<<-?\s*(['"]?)(\w+)\2[^\n]*)\n[\s\S]*?\n\s*\3\b/g, '$1')
  .replace(/(['"])((?:(?!\1)[\s\S])*)\1/g, (_, _quote, text) => (/^-[\w-]+$|hooksPath/i.test(text) ? text : ' TEXT '));

// "git", then its own options with their values, then the subcommand. So "git log -n 5" is not a commit.
const runs = (part, subcommand) => new RegExp(`\\bgit\\s+(?:-\\S+\\s+(?:[^-\\s]\\S*\\s+){0,2})*${subcommand}\\b`).test(part);
for (const part of bare.split(/&&|\|\||[;|\n]/)) {
  if (!/\bgit\b/.test(part)) continue;
  if (/hookspath/i.test(part) && !/--get\b/.test(part)) refuse('this changes where git finds its hooks.');
  if (runs(part, 'commit-tree')) refuse('this makes a commit without the hooks.');
  if (runs(part, 'commit') && /\s(--no-v\w*|-[a-zA-Z]*n[a-zA-Z]*)(\s|$)/.test(part)) refuse('this commit skips the QA hook.');
  if (runs(part, 'merge') && /\s--no-verify\b/.test(part)) refuse('this merge skips the QA hook.');
}
if (/qa-passes/.test(bare)) refuse('only scripts/qa.mjs may write a QA pass.');
