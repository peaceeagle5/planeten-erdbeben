// Tests for the database steps of the setup wizard that need no real database.
const test = require('node:test');
const assert = require('node:assert/strict');
const { requeueWithoutHelio } = require('./db');

test('repair: re-queues done events with missing heliocentric data OR without any positions', async () => {
  const seen = [];
  const conn = { query: async (sql) => { seen.push(sql); return [{ affectedRows: 7 }]; } };
  assert.equal(await requeueWithoutHelio(conn, 'anna_'), 7);
  const sql = seen[0].replace(/\s+/g, ' ');
  assert.match(sql, /^UPDATE `anna_events` SET sky_computed = 0 WHERE sky_computed = 1 AND \(/);
  assert.match(sql, /id IN \(SELECT event_id FROM `anna_body_positions` WHERE body <> 'Sun' AND helio_dist_au IS NULL\)/);
  assert.match(sql, /OR NOT EXISTS \(SELECT 1 FROM `anna_body_positions` b WHERE b\.event_id = `anna_events`\.id\)\)$/);
});
