// HTTP API for planetary positions. Start with: node app.js
// Example: GET /api/sky?lat=52.52&lon=13.405&date=2026-11-19T18:00:00Z
const http = require('node:http');
const { computeSky } = require('./src/planets');

const PORT = Number(process.env.PORT) || 3001;

const DECIMAL_RE = /^[+-]?\d+(\.\d+)?$/; // plain decimal numbers only: no "0x10", no "1e3", no blanks
// ISO 8601 date, optionally with time and zone: 2026-11-19, 2026-11-19T18:00, 2026-11-19T18:00:00.000Z, ...+01:00
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})(T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?)?$/;
// The astronomy search loops get very slow far from today (year 5000 takes minutes), so stay in this range.
const MIN_YEAR = 1600;
const MAX_YEAR = 2500;

function parseNumber(value, name, min, max) {
  const text = value === null ? '' : value.trim();
  if (text === '') throw new Error(`Missing parameter: ${name}`);
  const n = Number(text);
  if (!DECIMAL_RE.test(text) || n < min || n > max) {
    throw new Error(`Invalid ${name}: must be a number between ${min} and ${max}`);
  }
  return n;
}

function parseDate(value) {
  if (!value) return new Date(); // default: now
  const text = value.trim();
  const m = ISO_RE.exec(text);
  // A time without a zone would be read as the server's local time (different skies on a Berlin and a UTC
  // machine). Rule: no zone given = UTC, like a date without a time already is.
  const d = m && new Date(m[4] && !m[7] ? `${text}Z` : text);
  const [year, month, day] = m ? m.slice(1, 4).map(Number) : [];
  // new Date() quietly turns 2026-02-30 into March 2: check that the calendar day really exists
  const realDay = m && new Date(Date.UTC(year, month - 1, day)).getUTCDate() === day && month >= 1 && month <= 12;
  if (!d || Number.isNaN(d.getTime()) || !realDay) throw new Error('Invalid date: use ISO 8601, e.g. 2026-11-19T18:00:00Z');
  if (year < MIN_YEAR || year > MAX_YEAR) throw new Error(`Invalid date: the year must be between ${MIN_YEAR} and ${MAX_YEAR}`);
  return d;
}

function send(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(JSON.stringify(body, null, 2));
}

const server = http.createServer((req, res) => {
  // Fixed base: a broken Host header must not crash the server. A broken path ("//[x") still makes
  // new URL throw, so catch it: one bad request must never stop the whole API.
  let url;
  try {
    url = new URL(req.url, 'http://localhost');
  } catch {
    return send(res, 400, { error: 'Bad request path' });
  }

  if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });

  if (url.pathname === '/health') return send(res, 200, { status: 'ok' });

  if (url.pathname === '/api/sky') {
    try {
      const q = url.searchParams;
      const place = {
        latitude: parseNumber(q.get('lat'), 'lat', -90, 90),
        longitude: parseNumber(q.get('lon'), 'lon', -180, 180),
        elevation: q.has('elevation') ? parseNumber(q.get('elevation'), 'elevation', -500, 10000) : 0,
      };
      const date = parseDate(q.get('date'));
      const orb = q.has('orb') ? parseNumber(q.get('orb'), 'orb', 0, 15) : 8;
      return send(res, 200, computeSky(date, place, { orb }));
    } catch (err) {
      return send(res, 400, { error: err.message });
    }
  }

  send(res, 404, { error: 'Not found. Try /api/sky?lat=52.52&lon=13.405' });
});

server.listen(PORT, () => {
  console.log(`Planet API listening on http://localhost:${PORT}`);
});
