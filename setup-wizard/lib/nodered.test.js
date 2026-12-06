// Backfill: the wizard asks Node-RED to load one year. Wrong input must be refused before anything is sent.
const test = require('node:test');
const assert = require('node:assert/strict');
const { NodeRed } = require('./nodered');

function fakeNodeRed() {
  const nr = new NodeRed({ host: '127.0.0.1', port: 1 });
  const calls = [];
  nr.login = async () => { calls.push('login'); };
  nr.request = async (method, path, body) => { calls.push({ method, path, body }); };
  return { nr, calls };
}

test('backfill: wrong year or magnitude is refused before login', async () => {
  const next = new Date().getUTCFullYear() + 1;
  for (const [year, mag] of [[1989, '4.5'], [next, '4.5'], ['', '4.5'], ['abc', '4.5'], [2025, '4'], [2025, '7']]) {
    const { nr, calls } = fakeNodeRed();
    await assert.rejects(nr.injectBackfill(year, mag), /geht nicht/, `${year}/${mag}`);
    assert.deepEqual(calls, [], `${year}/${mag}: nothing may be sent`);
  }
});

test('backfill: 2025 at M4.5 and the running year are sent as one year range', async () => {
  const { nr, calls } = fakeNodeRed();
  await nr.injectBackfill('2025', '4.5');
  const sent = calls.find((c) => c.path);
  assert.equal(sent.path, '/inject/peb_backfill');
  assert.deepEqual(JSON.parse(sent.body.__user_inject_props__[0].v), { start: '2025-01-01', end: '2026-01-01', minmag: 4.5 });
  const now = new Date().getUTCFullYear();
  await assert.doesNotReject(fakeNodeRed().nr.injectBackfill(now, 5));
});
