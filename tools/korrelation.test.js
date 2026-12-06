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

test('options need the two dashes and a value', () => {
  assert.throws(() => args(['xxminmag', '5']), /Unbekannte Option "xxminmag"/);
  assert.throws(() => args(['--praefix']), /Nach --praefix fehlt der Wert/);
  assert.throws(() => args(['--minmag', '--suche']), /Nach --minmag fehlt der Wert/);
  assert.equal(args(['--praefix', 'anna_', '--suche']).praefix, 'anna_');
});

test('--help is a request, not an error', () => {
  assert.equal(args(['--help']).hilfe, true);
  assert.equal(args(['-h']).hilfe, true);
});

test('--minmag only takes plain decimals', () => {
  for (const bad of ['0x5', '1e0', '5abc', '-1']) assert.throws(() => args(['--minmag', bad]), /--minmag/, bad);
  assert.equal(args(['--minmag', '4,5']).minmag, 4.5);
  assert.equal(args(['--minmag', ' 5 ']).minmag, 5);
});
