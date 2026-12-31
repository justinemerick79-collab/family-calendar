#!/usr/bin/env node
/**
 * The quality gate. It picks a check level from the staged files, runs the checks, and saves a pass for that exact code.
 *
 *   npm run qa                    check the staged changes
 *   npm run qa -- --full          check everything (needed before a deploy)
 *   npm run qa -- --level         say which level the staged changes need, and stop
 *   node scripts/qa.mjs --check-commit | --check-deploy    used by the git hook and by firebase.json
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const LEVELS = ['quick', 'standard', 'full'];
const BASELINE = '.claude/skills/code-health/baseline.json';
const PRIVATE_WORDS = process.env.PRIVATE_WORDS ?? '../family-calendar-product/private-words.txt';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();
const lines = (text) => (text ? text.split('\n') : []);
const passFile = git('rev-parse', '--git-path', 'qa-passes.json');
const passes = () => {
  try {
    return JSON.parse(readFileSync(passFile, 'utf8'));
  } catch {
    return {};
  }
};
const fail = (message) => {
  console.error(`\nQA: STOPPED. ${message}`);
  process.exit(1);
};

/** A file that no rule names gets the full level. A new kind of file is a new kind of risk. */
export function levelOf(file) {
  if (/^(README|SETUP|CLAUDE)\.md$|^\.claude\/.*\.md$/.test(file)) return 'quick';
  // Known screens, by name, with no date, storage, sign-in or Google logic of their own.
  if (/^src\/((Month|Week)View|(Chore|Grocery|Note)List|(Day|Event|Settings)Sheet|Sheet|EventChip|Sidebar|Pickers|Keyboard|FamilyCalendar)\.tsx$|^src\/(styles\.css|categories\.ts|demo\.ts)$|^public\/icon/.test(file)) return 'standard';
  return 'full';
}
const highest = (levels) => LEVELS[Math.max(0, ...levels.map((l) => LEVELS.indexOf(l)))];
const stagedFiles = () => lines(git('diff', '--cached', '--name-only', '--no-renames'));
const neededLevel = () => highest(stagedFiles().map(levelOf));
const covers = (tree, level) => LEVELS.indexOf(passes()[tree]?.level) >= LEVELS.indexOf(level);

/** Tests read the files on disk, but a commit holds the staged files. The two must be the same. */
function requireAllStaged() {
  const loose = [...lines(git('diff', '--name-only')), ...lines(git('ls-files', '--others', '--exclude-standard'))];
  if (loose.length) fail(`These files are not staged, so the tests would check different code:\n  ${loose.join('\n  ')}\nStage them with "git add", or put them aside with "git stash".`);
}

/** Looks only at added lines, and prints the place but never the private text. */
function findPrivateDetails() {
  const words = existsSync(PRIVATE_WORDS)
    ? lines(readFileSync(PRIVATE_WORDS, 'utf8')).map((w) => w.trim().toLowerCase()).filter((w) => w && !w.startsWith('#'))
    : (console.log(`  Note: ${PRIVATE_WORDS} was not found, so family names were not checked.`), []);
  const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const wordPattern = escaped.length ? new RegExp(`(?<![\\p{L}\\p{N}])(${escaped.join('|')})(?![\\p{L}\\p{N}])`, 'iu') : null;
  const privateIn = (text) => {
    const emails = text.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) ?? [];
    if (emails.some((e) => !/@(example\.(com|org)|users\.noreply\.github\.com)$|^noreply@anthropic\.com$/i.test(e))) return 'an email address or calendar ID';
    if (/AIza[\w-]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY|"private_key"\s*:/.test(text)) return 'a key';
    return wordPattern?.test(text) ? 'a private word' : null;
  };
  const found = [];
  let file = '';
  let line = 0;
  let inHeader = false;
  for (const text of lines(git('diff', '--cached', '--unified=0', '--no-color', '--no-ext-diff'))) {
    if (text.startsWith('diff --git ')) inHeader = true;
    else if (inHeader && text.startsWith('+++ ')) file = text.slice(6);
    else if (text.startsWith('@@')) {
      inHeader = false;
      line = Number(/\+(\d+)/.exec(text)[1]) - 1;
    } else if (!inHeader && text.startsWith('+')) {
      line++;
      if (file === 'package-lock.json' || file === 'functions/package-lock.json') continue;
      const what = privateIn(text);
      if (what) found.push(`${file}:${line} has ${what}`);
    }
  }
  for (const name of lines(git('diff', '--cached', '--name-only', '--no-renames', '--diff-filter=d'))) {
    const what = privateIn(name);
    if (what) found.push(`The name of ${name} has ${what}`);
    if (/(^|\/)\.env(\.(?!example$).*)?$|service-account.*\.json$/.test(name)) found.push(`${name} must never be committed`);
  }
  if (found.length) throw new Error(`This repo is public.\n  ${found.join('\n  ')}`);
}

function findSkippedTests() {
  // "git grep" ends with code 1 when it finds nothing, so git() would throw.
  const { stdout } = spawnSync('git', ['grep', '--cached', '-nE', '(test|it|describe)(\\.[a-z]+)*\\.(only|skip|fixme|todo)\\(', '--', 'tests'], { encoding: 'utf8' });
  const found = lines(stdout.trim());
  if (found.length) throw new Error(`Skipped or isolated tests:\n  ${found.join('\n  ')}`);
}

/** The test scripts name their files. A file that no script names never runs: this happened to the color tests. */
function findForgottenTests() {
  const scripts = readFileSync('package.json', 'utf8');
  const forgotten = readdirSync('tests').filter((f) => f.endsWith('.test.ts') && !scripts.includes(`tests/${f}`));
  if (forgotten.length) throw new Error(`No script in package.json runs:\n  ${forgotten.join('\n  ')}`);
}

function checkBuild() {
  const files = readdirSync('dist/assets').filter((f) => /\.(js|css|woff2)$/.test(f)).map((f) => readFileSync(`dist/assets/${f}`));
  if (files.some((f) => f.includes('Soccer practice'))) throw new Error('The demo data is in the production build.');
  const kb = Math.round(files.reduce((sum, f) => sum + gzipSync(f).length, 0) / 1000);
  const { gzipKb } = JSON.parse(readFileSync(BASELINE, 'utf8'));
  console.log(`  Download size: ${kb} KB compressed (agreed size: ${gzipKb} KB).`);
  if (kb > gzipKb * 1.05) throw new Error(`The app grew more than 5%. Make it smaller, or write the new size and the reason in ${BASELINE}.`);
}

const command = (cmd, ...args) => () => {
  const { status, error } = spawnSync(cmd, args, { stdio: 'inherit' });
  if (error || status !== 0) throw new Error(error?.message ?? `"${[cmd, ...args].join(' ')}" failed.`);
};
const CHECKS = [
  ['quick', 'Private details', findPrivateDetails],
  ['quick', 'File format', command('git', 'diff', '--cached', '--check')],
  ['standard', 'No skipped tests', findSkippedTests],
  ['standard', 'No forgotten tests', findForgottenTests],
  ['standard', 'Types and build', command('npm', 'run', '--silent', 'build')],
  ['standard', 'Demo and download size', checkBuild],
  ['standard', 'Unused code', command('npx', '--no-install', 'knip')],
  ['standard', 'Date and calendar logic', command('npm', 'test', '--silent')],
  ['full', 'Cloud functions', command('npm', '--prefix', 'functions', 'run', '--silent', 'build')],
  ['full', 'Access rules', command('npm', 'run', '--silent', 'test:rules')],
  // The browser tests come last because they are the slowest.
  ['standard', 'Browser tests', (level) => command('npx', '--no-install', 'playwright', 'test', ...(level === 'full' ? [] : ['--grep-invert', '@full']))()],
];

function run(level) {
  requireAllStaged();
  const tree = git('write-tree');
  console.log(`QA level: ${level}`);
  for (const [from, name, check] of CHECKS) {
    if (LEVELS.indexOf(level) < LEVELS.indexOf(from)) continue;
    console.log(`\n> ${name}`);
    try {
      check(level);
    } catch (error) {
      fail(`${name}: ${error.message}`);
    }
  }
  requireAllStaged();
  if (git('write-tree') !== tree) fail('The code changed while the checks ran. Run them again.');
  // A lower run after a full one must not take the full pass away.
  const best = covers(tree, level) ? passes()[tree].level : level;
  const kept = Object.entries(passes()).filter(([t]) => t !== tree).slice(-49);
  writeFileSync(passFile, JSON.stringify(Object.fromEntries([...kept, [tree, { level: best, at: new Date().toISOString() }]]), null, 1));
  console.log(`\nQA: PASSED at level "${level}". The pass is valid only for this exact code.`);
  sweepReminder();
}

function sweepReminder() {
  const { sweptAt } = JSON.parse(readFileSync(BASELINE, 'utf8'));
  const { status, stdout } = spawnSync('git', ['rev-list', '--count', `${sweptAt}..HEAD`], { encoding: 'utf8' });
  const count = status === 0 ? Number(stdout) : Infinity;
  if (count >= 10) console.log('Reminder: a full code health sweep is due (10 or more commits since the last one). Use /code-health.');
}

const option = process.argv[2];
if (option === '--check-commit') {
  const level = neededLevel();
  if (!covers(git('write-tree'), level)) fail(`This commit needs a "${level}" pass for this exact code. Stage the files, run "npm run qa", then commit in a separate step.`);
} else if (option === '--check-deploy') {
  requireAllStaged();
  if (git('diff', '--cached', '--name-only')) fail('Commit the staged changes before a deploy.');
  if (!covers(git('rev-parse', 'HEAD^{tree}'), 'full')) fail('A deploy needs a "full" pass for the committed code. Run "npm run qa -- --full".');
} else if (option === '--level') {
  for (const file of stagedFiles()) console.log(`${levelOf(file).padEnd(9)} ${file}`);
  console.log(`Level: ${neededLevel()}`);
} else if (option === '--full') run('full');
else if (option) fail(`Unknown option: ${option}`);
else run(neededLevel());
