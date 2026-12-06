// Acceptance: a pupil types commands for the correlation finder (with typos) and calls the planet API.
// Wrong input must get a clear message and must never freeze anything. Needs no database.
const test = require('node:test');
const assert = require('node:assert/strict');
const { runProgram, startProgram, testPort } = require('./helpers');

const KORR = 'tools/korrelation.js';

test('korrelation: wrong metric, body or magnitude is refused before touching the database', async (t) => {
  for (const [args, expected] of [
    [['--metrik', 'foo'], /Unbekannte Metrik/],
    [['--koerper', 'Mond'], /Unbekannter Körper/],
    [['--minmag', 'abc'], /--minmag/],
    [['--schritt', 'abc'], /--schritt/],
  ]) {
    await t.test(args.join(' '), async () => {
      const { code, out } = await runProgram(KORR, args);
      assert.equal(code, 1);
      assert.match(out, expected);
    });
  }
});

// BUG-6: the message says "zwischen 1 und 180", but 0.5 is accepted (720 groups, chi-square on tiny counts).
test('korrelation: --schritt 0.5 is refused like the message says', async () => {
  const { code, out } = await runProgram(KORR, ['--schritt', '0.5']);
  assert.equal(code, 1);
  assert.match(out, /--schritt muss zwischen 1 und 180/);
});

// BUG-7: a typo in an option name (--minmg) is ignored silently, so the analysis runs with M >= 0.
test('korrelation: a misspelled option is reported', async () => {
  const { code, out } = await runProgram(KORR, ['--minmg', '5']);
  assert.equal(code, 1);
  assert.match(out, /--minmg/);
});

test('planet API: happy path and clear errors', async (t) => {
  const port = testPort(1);
  const { child } = await startProgram('app.js', { PORT: String(port) }, /listening/);
  const get = (q) => fetch(`http://127.0.0.1:${port}/api/sky?${q}`, { signal: AbortSignal.timeout(3000) });
  try {
    await t.test('Berlin at a fixed time', async () => {
      const r = await get('lat=52.52&lon=13.405&date=2026-11-19T18:00:00Z');
      assert.equal(r.status, 200);
      const body = await r.json();
      assert.equal(body.observer.latitude, 52.52);
    });
    await t.test('text instead of a number', async () => {
      assert.equal((await get('lat=abc&lon=1')).status, 400);
    });
    await t.test('German decimal comma is refused, not misread', async () => {
      assert.equal((await get('lat=52,52&lon=13,4')).status, 400);
    });
    // BUG-3: a blank latitude becomes 0 (equator) instead of "Missing parameter".
    await t.test('blank latitude is "missing"', async () => {
      assert.equal((await get('lat=%20&lon=0')).status, 400);
    });
  } finally {
    child.kill();
  }
});

// BUG-2: date=12345 (year 12345) keeps the CPU busy for minutes; the whole API stops answering.
test('planet API: a far-away date answers within 3 s', async () => {
  const port = testPort(2);
  const { child } = await startProgram('app.js', { PORT: String(port) }, /listening/);
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/sky?lat=0&lon=0&date=12345`, { signal: AbortSignal.timeout(3000) });
    assert.equal(r.status, 400);
  } finally {
    child.kill('SIGKILL');
  }
});

// Security re-review M4: a broken request path ("//[x") made new URL throw and stopped the API.
test('planet API: a broken request path gets 400 and the API keeps running', async () => {
  const net = require('node:net');
  const port = testPort(3);
  const { child } = await startProgram('app.js', { PORT: String(port) }, /listening/);
  try {
    const first = await new Promise((resolve, reject) => {
      const s = net.connect(port, '127.0.0.1', () => s.write('GET //[x HTTP/1.1\r\nHost: localhost\r\n\r\n'));
      s.once('data', (d) => { resolve(String(d).split('\r\n')[0]); s.destroy(); });
      s.once('error', reject);
    });
    assert.match(first, /400/);
    const r = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(3000) });
    assert.equal(r.status, 200);
  } finally {
    child.kill();
  }
});

// Pascal, 2026-12-06: a time without a zone is UTC, on every machine.
test('planet API: a time without a zone counts as UTC', async () => {
  const port = testPort(4);
  const { child } = await startProgram('app.js', { PORT: String(port), TZ: 'Europe/Berlin' }, /listening/);
  try {
    const sky = async (d) => (await (await fetch(`http://127.0.0.1:${port}/api/sky?lat=52.5&lon=13.4&date=${d}`)).json());
    const local = await sky('2026-06-01T12:00');
    const utc = await sky('2026-06-01T12:00:00Z');
    assert.equal(utc.time, "2026-06-01T12:00:00.000Z");
    assert.equal(local.time, utc.time);
  } finally {
    child.kill();
  }
});
