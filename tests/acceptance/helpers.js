// Shared helpers for the acceptance tests: start a real program, wait for its start line, stop it.
// The acceptance tests check whole user journeys (what a pupil does), not single functions.
const { spawn } = require('node:child_process');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const START_TIMEOUT_MS = 15000;
const POLL_MS = 100;

/** Starts `node <script>` in the project folder and resolves once `pattern` shows up in its output. */
function startProgram(script, env, pattern) {
  const child = spawn(process.execPath, [script], { cwd: ROOT, env: { ...process.env, ...env } });
  let output = '';
  child.stdout.on('data', (d) => { output += d; });
  child.stderr.on('data', (d) => { output += d; });
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const timer = setInterval(() => {
      const m = pattern.exec(output);
      if (m) {
        clearInterval(timer);
        resolve({ child, match: m, output: () => output });
      } else if (Date.now() - started > START_TIMEOUT_MS || child.exitCode !== null) {
        clearInterval(timer);
        child.kill();
        reject(new Error(`${script} did not start. Output:\n${output}`));
      }
    }, POLL_MS);
  });
}

/** Runs `node <script> ...args` to the end. Resolves with {code, out}. */
function runProgram(script, args, timeoutMs = 20000) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script, ...args], { cwd: ROOT });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    const timer = setTimeout(() => child.kill(), timeoutMs);
    child.on('exit', (code) => { clearTimeout(timer); resolve({ code, out }); });
  });
}

/** A free-ish high port per test file, so parallel test files do not collide. */
const testPort = (offset) => 18700 + offset + (process.pid % 50) * 4;

module.exports = { ROOT, startProgram, runProgram, testPort };
