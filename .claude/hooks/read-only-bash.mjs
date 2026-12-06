// PreToolUse hook for the reviewer subagent: lets a shell command through only
// if every part of it only reads, such as git diff, git log, git show and grep.
// A subagent's tool list can't limit Bash to some commands, so this hook does.
// Anything it can't be sure of is blocked; the reviewer can use Read instead.
import { readFileSync } from "node:fs";

const READ_ONLY_GIT = new Set([
  "blame",
  "cat-file",
  "describe",
  "diff",
  "for-each-ref",
  "grep",
  "log",
  "ls-files",
  "ls-tree",
  "merge-base",
  "name-rev",
  "rev-list",
  "rev-parse",
  "shortlog",
  "show",
  "status",
]);

// Flags that turn an otherwise reading command into one that writes or runs.
const WRITING_FLAGS = {
  git: [/^--output/, /^-O/, /^--open-files-in-pager/, /^--ext-diff$/],
  find: [/^-(exec|execdir|ok|okdir|delete|fprint|fprint0|fprintf|fls)$/],
  rg: [/^--pre/],
  sort: [/^-[a-zA-Z]*o/, /^--output/],
};

const READ_ONLY_COMMANDS = new Set([
  "basename",
  "cat",
  "cd",
  "cut",
  "diff",
  "dirname",
  "echo",
  "file",
  "find",
  "git",
  "grep",
  "head",
  "ls",
  "pwd",
  "realpath",
  "rg",
  "sort",
  "stat",
  "tail",
  "tr",
  "wc",
]);

// Branch names that only list: anything else could create or delete a branch.
const BRANCH_LISTING_FLAGS =
  /^(-a|-r|-v|-vv|-l|--all|--remotes|--verbose|--list|--show-current|--contains|--no-contains|--merged|--no-merged|--points-at|--sort=.*|--format=.*)$/;
const BRANCH_TAKES_ARGUMENT =
  /^(-l|--list|--contains|--no-contains|--merged|--no-merged|--points-at)$/;

const SEPARATORS = new Set(["|", "||", "&&", ";", "\n"]);
const DISCARDED_OUTPUT = /^(\d|&)?>>?\s*(\/dev\/null|&[12])/;

class Blocked extends Error {}

function readQuoted(command, start, quote) {
  const end = command.indexOf(quote, start + 1);
  if (end === -1) throw new Blocked("an unclosed quote");
  const text = command.slice(start + 1, end);
  if (quote === '"' && /`|\$\(/.test(text)) {
    throw new Blocked("a command inside quotes");
  }
  return { text, next: end + 1 };
}

function readOperator(command, i) {
  const rest = command.slice(i);
  const redirect = rest.match(DISCARDED_OUTPUT);
  if (redirect) return { skip: redirect[0].length };
  const operator = ["&&", "||", "|", ";", "\n"].find((op) => rest.startsWith(op));
  if (operator) return { operator };
  if (/^[<>&`()]|^\$\(/.test(rest)) {
    throw new Blocked(`"${rest[0]}" (a redirect, background job or subshell)`);
  }
  return null;
}

function tokenize(command) {
  const tokens = [];
  let word = null;
  const endWord = () => {
    if (word !== null) tokens.push(word);
    word = null;
  };
  for (let i = 0; i < command.length;) {
    const char = command[i];
    if (char === "'" || char === '"') {
      const { text, next } = readQuoted(command, i, char);
      word = (word ?? "") + text;
      i = next;
      continue;
    }
    if (char === "\\" && i + 1 < command.length) {
      word = (word ?? "") + command[i + 1];
      i += 2;
      continue;
    }
    const found = readOperator(command, i);
    if (found) {
      endWord();
      if (found.operator) tokens.push({ operator: found.operator });
      i += found.skip ?? found.operator.length;
      continue;
    }
    if (/\s/.test(char)) endWord();
    else word = (word ?? "") + char;
    i += 1;
  }
  endWord();
  return tokens;
}

function splitCommands(tokens) {
  const commands = [[]];
  for (const token of tokens) {
    if (typeof token === "object" && SEPARATORS.has(token.operator)) {
      commands.push([]);
    } else {
      commands.at(-1).push(token);
    }
  }
  return commands.filter((words) => words.length > 0);
}

function checkGitBranch(args) {
  if (!args.every((arg, i) => isBranchListingArgument(args, i))) {
    throw new Blocked("git branch with anything but listing flags");
  }
}

function isBranchListingArgument(args, i) {
  if (BRANCH_LISTING_FLAGS.test(args[i])) return true;
  return args.slice(0, i).some((arg) => BRANCH_TAKES_ARGUMENT.test(arg));
}

function gitSubcommand(args) {
  let i = 0;
  while (args[i] === "--no-pager" || args[i] === "-C") {
    i += args[i] === "-C" ? 2 : 1;
  }
  return { name: args[i], rest: args.slice(i + 1) };
}

function checkGit(args) {
  const { name, rest } = gitSubcommand(args);
  if (name === "branch") return checkGitBranch(rest);
  if (!READ_ONLY_GIT.has(name)) {
    throw new Blocked(`git ${name ?? ""} (only git commands that read)`);
  }
}

function checkCommand([name, ...args]) {
  if (typeof name !== "string" || !READ_ONLY_COMMANDS.has(name)) {
    throw new Blocked(`${name} (not on the list of commands that only read)`);
  }
  const writing = WRITING_FLAGS[name] ?? [];
  const flag = args.find((arg) => writing.some((pattern) => pattern.test(arg)));
  if (flag) throw new Blocked(`${name} ${flag}, which writes or runs things`);
  if (name === "git") checkGit(args);
}

function blockReason(command) {
  try {
    splitCommands(tokenize(command)).forEach(checkCommand);
    return null;
  } catch (error) {
    if (!(error instanceof Blocked)) throw error;
    return `Blocked: the reviewer runs only commands that read, and this command has ${error.message}. Use Read, Grep or Glob, or a read-only command such as git diff, git log, git show or grep.`;
  }
}

const { tool_input: input = {} } = JSON.parse(readFileSync(0, "utf8"));
const reason = typeof input.command === "string" ? blockReason(input.command) : null;
if (reason) {
  process.stderr.write(reason + "\n");
  process.exit(2);
}
