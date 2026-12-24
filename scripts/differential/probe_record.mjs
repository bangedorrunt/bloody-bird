// Records the TypeScript reference CLI's behaviour for every case in cases.mjs into
// tests/fixtures/probe/. The Blood test `differential_tests.blood` replays the
// same argv and replies and compares exit code, stdout, stderr and requests.
//
//   node scripts/differential/record.mjs <dir-with-reference-and-node_modules>
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cases } from './probe_cases.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const reference = path.resolve(process.argv[2] ?? path.join(root, 'reference/bird-tweet-cli'));
const outDir = path.join(root, 'tests/fixtures/probe');

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const names = new Set();
for (const testCase of cases) {
  if (names.has(testCase.name)) {
    throw new Error(`duplicate case ${testCase.name}`);
  }
  names.add(testCase.name);

  const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bird-diff-')));
  const home = path.join(temp, 'home');
  const cwd = path.join(temp, 'work');
  fs.mkdirSync(home);
  fs.mkdirSync(cwd);
  for (const [name, content] of Object.entries(testCase.files ?? {})) {
    const target = name.startsWith('~/') ? path.join(home, name.slice(2)) : path.join(cwd, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }

  const env = {
    ...(testCase.noCreds ? {} : { AUTH_TOKEN: 'test_auth_token', CT0: 'test_ct0_token' }),
    ...(testCase.env ?? {}),
  };
  const specPath = path.join(temp, 'spec.json');
  const logPath = path.join(temp, 'log.json');
  fs.writeFileSync(specPath, JSON.stringify({ replies: testCase.replies ?? [], tty: testCase.tty ?? false }));
  const stdoutPath = path.join(temp, 'stdout');
  const stderrPath = path.join(temp, 'stderr');
  const stdout = fs.openSync(stdoutPath, 'w');
  const stderr = fs.openSync(stderrPath, 'w');
  const argv = testCase.argv.map((arg) => arg.replaceAll('{CWD}', cwd));
  const result = spawnSync(
    process.execPath,
    [
      '--no-deprecation',
      '--import',
      path.join(reference, 'node_modules/tsx/dist/loader.mjs'),
      '--import',
      path.join(here, 'stub.mjs'),
      path.join(reference, 'src/cli.ts'),
      ...argv,
    ],
    {
      cwd,
      env: { ...env, HOME: home, PATH: process.env.PATH, DIFF_SPEC: specPath, DIFF_LOG: logPath },
      stdio: ['ignore', stdout, stderr],
      timeout: 60_000,
    },
  );
  fs.closeSync(stdout);
  fs.closeSync(stderr);
  if (result.status === null) {
    throw new Error(`${testCase.name}: reference did not exit (${result.signal})`);
  }

  const normalize = (text) => text.replaceAll(cwd, '/work').replaceAll(home, '/home/test');
  const log = JSON.parse(fs.readFileSync(logPath, 'utf8'));
  // An exception nothing catches is printed by Node itself, past the stream hooks, with the
  // reference's source and stack. Only its message line is behaviour the port can match.
  const stderrText = fs.readFileSync(stderrPath, 'utf8');
  const uncaught = /\n\n(Error: .*)\n    at /.exec(stderrText);
  const uncaughtSystem = /\n\n\[Error: (.*)\] \{/.exec(stderrText);
  const uncaughtMessage = uncaught ? uncaught[1] : uncaughtSystem ? `Error: ${uncaughtSystem[1]}` : null;
  if (uncaughtMessage) {
    log.transcript.push({ stream: 'err', text: `${uncaughtMessage}\n` });
  }
  const record = {
    argv: testCase.argv.map((arg) => arg.replaceAll('{CWD}', '/work')),
    env,
    tty: testCase.tty ?? false,
    files: testCase.files ?? {},
    replies: (testCase.replies ?? []).map((reply) => ({
      status: reply.status ?? 200,
      headers: Object.entries(reply.headers ?? {}),
      body: reply.body ?? '',
      error: reply.error ?? '',
    })),
    expect: {
      code: result.status,
      stdout: normalize(fs.readFileSync(stdoutPath, 'utf8')),
      stderr: normalize(uncaughtMessage ? `${uncaughtMessage}\n` : stderrText),
      transcript: log.transcript.map((chunk) => ({ stream: chunk.stream, text: normalize(chunk.text) })),
      requests: log.requests,
    },
  };
  fs.writeFileSync(path.join(outDir, `${testCase.name}.json`), `${JSON.stringify(record, null, 1)}\n`);
  fs.rmSync(temp, { recursive: true, force: true });
}
console.log(`recorded ${cases.length} cases`);
