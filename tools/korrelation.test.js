// Tests for the command line of the correlation finder (no database needed).
const test = require('node:test');
const assert = require('node:assert/strict');
const { args } = require('./korrelation');

test('--minmag accepts a decimal point and the German decimal comma', () => {
  assert.equal(args(['--minmag', '4.5']).minmag, 4.5);
  assert.equal(args(['--minmag', '4,5']).minmag, 4.5);
  assert.equal(args([]).minmag, 0);
});

test('--minmag rejects nonsense instead of silently using 0 quakes', () => {
  for (const bad of ['abc', '-1', '11', '']) {
    assert.throws(() => args(['--minmag', bad]), /--minmag muss eine Zahl zwischen 0 und 10/, bad);
  }
});
