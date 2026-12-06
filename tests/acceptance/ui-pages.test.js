// The two browser pages are single HTML files. A broken edit once cut one off in the middle and once
// hid a line of code behind a comment, and no other test noticed. These checks catch that kind of damage.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT } = require('./helpers');

const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

for (const [file, mustHave] of [
  ['lern-cockpit/ui.html', ['<script type="module" src="ui/app.mjs"></script>', 'id="themeBtn"', 'id="ask"', '.ed-keys']],
  ['setup-wizard/ui.html', ['id="themeBtn"', 'id="install"', 'id="bf-year"', '</script>']],
]) {
  test(`${file} is complete`, () => {
    const html = read(file);
    assert.match(html.trimEnd(), /<\/html>$/, 'the page must end with </html>');
    for (const part of mustHave) assert.ok(html.includes(part), `missing: ${part}`);
  });
}

test('setup wizard: the backfill year list runs from this year down to 1990', () => {
  const html = read('setup-wizard/ui.html');
  const code = html.match(/const thisYear = [^\n]*\n(for \(let y = thisYear[\s\S]*?\n\})/);
  assert.ok(code, 'year-list code not found');
  const years = [];
  const $ = () => ({ add: (o) => years.push(Number(o.value)) });
  const Option = function (text, value) { this.value = value; };
  new Function('$', 'Option', `const thisYear = new Date().getUTCFullYear();\n${code[1]}`)($, Option);
  assert.equal(years[0], new Date().getUTCFullYear());
  assert.equal(years.at(-1), 1990);
  assert.equal(years.length, new Date().getUTCFullYear() - 1990 + 1);
});
