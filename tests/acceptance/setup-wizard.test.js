// Acceptance: a pupil opens the setup wizard, gets the page, the SQL for their own tables and the
// flow export, and ends the setup. Needs no database, Node-RED or Grafana (QA plan docs/qa/nightly-qa.md).
const test = require('node:test');
const assert = require('node:assert/strict');
const { startProgram, testPort } = require('./helpers');
const { prefixFromName } = require('../../shared/tables');

test('setup wizard: page, own tables, flow export, quit', async (t) => {
  const port = testPort(0);
  const { child, match } = await startProgram('setup-wizard/server.js',
    { SETUP_NO_BROWSER: '1', SETUP_PORT: String(port) }, /http:\/\/127\.0\.0\.1:(\d+)\/\?t=([a-f0-9]+)/);
  const base = `http://127.0.0.1:${match[1]}`;
  const token = match[2];
  const api = (p, body) => fetch(base + p, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-setup-token': token }, body: JSON.stringify(body),
  });
  const exited = new Promise((resolve) => child.on('exit', resolve));
  try {
    await t.test('the link from the window opens the page; without token it is refused', async () => {
      const page = await fetch(`${base}/?t=${token}`);
      assert.equal(page.status, 200);
      assert.match(await page.text(), /Lokale Docker-Umgebung/);
      assert.equal((await fetch(`${base}/`)).status, 403);
    });

    await t.test('"Anna Müller" gets her own tables anna_mueller_*', async () => {
      const db = { database: 'planeten_erdbeben', tablePrefix: prefixFromName('Anna Müller') };
      const r = await (await api('/api/schema', { db })).json();
      assert.equal(r.ok, true);
      assert.equal(r.prefix, 'anna_mueller_');
      assert.match(r.sql, /CREATE TABLE IF NOT EXISTS `?anna_mueller_events/);
      assert.match(r.sql, /`?plates`?/); // shared plates stay unprefixed
    });

    await t.test('an invalid prefix gets a German message, not a crash', async () => {
      const db = { database: 'planeten_erdbeben', tablePrefix: 'x`; DROP TABLE events; --' };
      const r = await (await api('/api/schema', { db })).json();
      assert.equal(r.ok, false);
      assert.match(r.message, /Tabellen-Präfix/);
    });

    await t.test('flow export has the address and prefix but no password', async () => {
      const db = { host: '127.0.0.1', port: 3307, serverHost: 'mariadb', serverPort: '3306', database: 'planeten_erdbeben',
        user: 'planeten', password: 'geheim-123', tablePrefix: 'anna_mueller_' };
      const r = await (await api('/api/flow', { db, owner: 'Anna Müller' })).json();
      assert.equal(r.ok, true);
      assert.match(r.json, /"host": "mariadb"/);
      assert.match(r.json, /anna_mueller_/);
      assert.doesNotMatch(r.json, /geheim-123/);
    });

    await t.test('"Setup beenden" ends the program cleanly', async () => {
      assert.equal((await (await api('/api/quit', {})).json()).ok, true);
      assert.equal(await exited, 0);
    });
  } finally {
    if (child.exitCode === null) child.kill();
  }
});

// BUG-4 (Pascal's decision 5): a name without Latin letters would silently mean the shared tables.
// The wizard refuses it and asks for a Latin spelling, so nobody writes into the shared tables by accident.
test('a non-Latin name is refused with a request for a Latin spelling', async () => {
  const { child, match } = await startProgram('setup-wizard/server.js',
    { SETUP_NO_BROWSER: '1', SETUP_PORT: String(testPort(5)) }, /http:\/\/127\.0\.0\.1:(\d+)\/\?t=([a-f0-9]+)/);
  try {
    const call = async (p, body) => (await fetch(`http://127.0.0.1:${match[1]}${p}`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-setup-token': match[2] }, body: JSON.stringify(body),
    })).text();
    const db = { host: '127.0.0.1', database: 'planeten_erdbeben', tablePrefix: '' };
    for (const owner of ['Ольга', '李雷']) {
      const flow = JSON.parse(await call('/api/flow', { db, owner }));
      assert.equal(flow.ok, false, owner);
      assert.match(flow.message, /lateinischen Buchstaben/);
      const install = await call('/api/install', { owner, steps: { db: true }, db });
      assert.match(install, /"type":"error".*lateinischen Buchstaben/, owner);
      assert.doesNotMatch(install, /"type":"step"/, `${owner}: nothing may start`);
    }
    assert.equal(JSON.parse(await call('/api/flow', { db, owner: 'Olga' })).ok, true, 'Latin spelling works');
  } finally {
    child.kill();
  }
});
