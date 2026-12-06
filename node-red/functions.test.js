// Runs the Node-RED function-node code outside Node-RED, with small stand-ins for msg, node and env.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

/** Runs a function node file like Node-RED does: the code is the body of function(msg, node, env). */
function runFunction(file, { msg, prefix, computeSky }) {
  const code = fs.readFileSync(path.join(__dirname, 'functions', file), 'utf8');
  const errors = [];
  const node = { error: (m) => errors.push(m), warn: () => {}, status: () => {}, send: () => {}, done: () => {} };
  const env = { get: (name) => (name === 'TABLE_PREFIX' ? prefix : undefined) };
  // compute-sky.js runs below src/planets.js in the real flow; here a stand-in computeSky is passed in.
  const result = new Function('msg', 'node', 'env', 'computeSky', code)(msg, node, env, computeSky);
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

test('compute-sky: the event is only marked done if all its positions are in the table', () => {
  const body = (name) => ({
    body: name, equatorial: { rightAscensionHours: 1, declinationDeg: 2, distanceAU: 3 },
    horizontal: { azimuthDeg: 4, altitudeDeg: 5, aboveHorizon: true }, ecliptic: { longitudeDeg: 6, latitudeDeg: 7, sign: 'Aries', degreeInSign: 6 },
    constellation: { name: 'Psc' }, magnitude: -1, phaseFraction: 0.5, retrograde: false, heliocentric: null,
  });
  const computeSky = () => ({ bodies: [body('Sun'), body('Moon'), body('Mars')], aspects: [], moonPhaseDeg: 90 });
  const msg = { event: { id: 42, latitude: 1, longitude: 2, time_iso: '2025-01-01T00:00:00.000Z' } };
  const { result, errors } = runFunction('compute-sky.js', { msg, prefix: 'anna_', computeSky });
  assert.deepEqual(errors, []);
  const msgs = result[0];
  assert.match(msgs[0].topic, /^REPLACE INTO anna_body_positions /);
  const last = msgs.at(-1);
  assert.match(last.topic, /UPDATE anna_events SET moon_phase_deg = \?, sky_computed = 1 WHERE id = \?/);
  assert.match(last.topic, /\(SELECT COUNT\(\*\) FROM anna_body_positions WHERE event_id = \?\) >= \?/);
  assert.deepEqual(last.payload, [90, 42, 42, 3]);
});
