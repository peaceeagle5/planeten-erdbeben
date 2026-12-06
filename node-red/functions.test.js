// Runs the Node-RED function-node code outside Node-RED, with small stand-ins for msg, node and env.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

/** Runs a function node file like Node-RED does: the code is the body of function(msg, node, env). */
function runFunction(file, { msg, prefix }) {
  const code = fs.readFileSync(path.join(__dirname, 'functions', file), 'utf8');
  const errors = [];
  const node = { error: (m) => errors.push(m), warn: () => {}, status: () => {}, send: () => {}, done: () => {} };
  const env = { get: (name) => (name === 'TABLE_PREFIX' ? prefix : undefined) };
  const result = new Function('msg', 'node', 'env', code)(msg, node, env);
  return { result, errors };
}

const USGS = {
  payload: {
    features: [{
      id: 'us1', properties: { type: 'earthquake', mag: 5.1, time: Date.UTC(2025, 0, 1), place: 'Somewhere' },
      geometry: { coordinates: [13.4, 52.5, 10] },
    }],
  },
};

test('valid prefix ends up in the table name', () => {
  const { result, errors } = runFunction('pending-sql.js', { msg: {}, prefix: 'anna_' });
  assert.deepEqual(errors, []);
  assert.match(result.topic, /FROM anna_events /);
});

test('empty prefix uses the plain table names', () => {
  const { result, errors } = runFunction('split-usgs.js', { msg: structuredClone(USGS), prefix: '' });
  assert.deepEqual(errors, []);
  const sql = [result].flat(2).map((m) => m.topic);
  assert.ok(sql.length >= 1 && sql.every((s) => s.startsWith('INSERT IGNORE INTO events ')));
});

for (const file of ['pending-sql.js', 'split-usgs.js', 'compute-sky.js']) {
  for (const bad of ['x; DROP TABLE events; --', 'Anna_', 'anna', '1anna_']) {
    test(`${file}: invalid prefix ${JSON.stringify(bad)} stops with a clear error, no SQL`, () => {
      const msg = file === 'split-usgs.js' ? structuredClone(USGS) : { event: { id: 1 } };
      const { result, errors } = runFunction(file, { msg, prefix: bad });
      assert.equal(result, null);
      assert.equal(errors.length, 1);
      assert.match(errors[0], /TABLE_PREFIX .* ist ungültig/);
    });
  }
}
