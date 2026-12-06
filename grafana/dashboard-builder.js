// Builds the Grafana dashboard from the panel queries in grafana/queries.sql.
// Used by the setup wizard, and from the command line:
//
//   node grafana/dashboard-builder.js                     # only write dashboard.json
//   GRAFANA_URL=http://127.0.0.1:3000 GRAFANA_USER=admin GRAFANA_PASSWORD=... \
//     node grafana/dashboard-builder.js                   # write + upload
//   (or GRAFANA_TOKEN=<service account token> instead of user/password)
//   TABLE_PREFIX=anna_ node grafana/dashboard-builder.js  # queries read anna_events, ...
const { readAsset } = require('../shared/assets');
const { normalizePrefix, withPrefix } = require('../shared/tables');

// ---------------------------------------------------------------------------
// Parse queries.sql: blocks start with "-- ====", "-- N) Title", "-- ===="
// ---------------------------------------------------------------------------
function loadQueries() {
  const lines = readAsset('grafana/queries.sql').split('\n');
  const queries = {};
  let current = null;
  for (let i = 0; i < lines.length; i++) {
    const header = lines[i].match(/^-- (\d+)\) /);
    if (header && /^-- =+/.test(lines[i - 1] || '')) {
      current = Number(header[1]);
      queries[current] = [];
      while (i + 1 < lines.length && lines[i + 1].startsWith('--')) i++; // skip rest of header
      continue;
    }
    if (current && !lines[i].startsWith('--')) queries[current].push(lines[i]);
  }
  for (const k of Object.keys(queries)) queries[k] = queries[k].join('\n').trim().replace(/;$/, '');
  return queries;
}

const DS = { type: 'mysql', uid: '${ds}' };
/** Business Charts (Apache ECharts) panel plugin, for the solar system view. Must be installed in Grafana. */
const ECHARTS_PLUGIN = 'volkovlabs-echarts-panel';
const target = (sql) => ({ refId: 'A', datasource: DS, editorMode: 'code', rawQuery: true, format: 'table', rawSql: sql });

// Sunny Side Up colours (the Lern-Cockpit's palette), in mid tones that stay readable in Grafana's
// light AND dark theme: rose = earthquakes, sea = control events (amber tints: see Z_COLORS, DIFF_TINT).
const ROSE = '#c2405a';
const SEA = '#3a8aa1';
const QUAKE_COLOR = ROSE;
const CONTROL_COLOR = SEA;
const PLATE_COLOR = SEA;

// The database stores English names (zodiac_sign, body, aspect). Where a query returns those columns,
// Grafana shows them in German via value mappings; queries that only build labels (moon phase, horizon,
// zodiac sign in query 3, selection) return German text directly.
const DE = {
  Aries: 'Widder', Taurus: 'Stier', Gemini: 'Zwillinge', Cancer: 'Krebs', Leo: 'Löwe', Virgo: 'Jungfrau',
  Libra: 'Waage', Scorpio: 'Skorpion', Sagittarius: 'Schütze', Capricorn: 'Steinbock', Aquarius: 'Wassermann', Pisces: 'Fische',
  Sun: 'Sonne', Moon: 'Mond', Mercury: 'Merkur', Venus: 'Venus', Mars: 'Mars', Jupiter: 'Jupiter', Saturn: 'Saturn',
  Uranus: 'Uranus', Neptune: 'Neptun', Pluto: 'Pluto', Earth: 'Erde',
  conjunction: 'Konjunktion', sextile: 'Sextil', square: 'Quadrat', trine: 'Trigon', opposition: 'Opposition',
};
const BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
/** Exact value -> German, e.g. "Aries" -> "Widder". */
const valueMapping = (names) => ({ type: 'value', options: Object.fromEntries(names.map((n, i) => [n, { text: DE[n], index: i }])) });
/** "Sagittarius 13.8° R" -> "Schütze 13.8° R" (regex mapping, $1 = the rest of the text). */
const signTextMappings = SIGNS.map((n, i) => ({ type: 'regex', options: { pattern: `^${n} (.*)$`, result: { text: `${DE[n]} $1`, index: i } } }));

// quakes_pct / control_pct get the same names and colors everywhere
const comparisonOverrides = [
  { matcher: { id: 'byName', options: 'quakes_pct' }, properties: [
    { id: 'displayName', value: 'Erdbeben' },
    { id: 'color', value: { mode: 'fixed', fixedColor: QUAKE_COLOR } }] },
  { matcher: { id: 'byName', options: 'control_pct' }, properties: [
    { id: 'displayName', value: 'Kontrolle (gleicher Ort, zufällige Zeit)' },
    { id: 'color', value: { mode: 'fixed', fixedColor: CONTROL_COLOR } }] },
];

function barChart(id, title, description, sql, xField, gridPos, { rotate = 0 } = {}) {
  return {
    id, type: 'barchart', title, description, gridPos, datasource: DS, targets: [target(sql)],
    fieldConfig: { defaults: { unit: 'percent', decimals: 1, min: 0, custom: { fillOpacity: 80, lineWidth: 0 } }, overrides: comparisonOverrides },
    options: {
      xField, orientation: 'auto', groupWidth: 0.75, barWidth: 0.9, showValue: 'never', stacking: 'none',
      xTickLabelRotation: rotate, legend: { showLegend: true, displayMode: 'list', placement: 'bottom' },
      tooltip: { mode: 'multi', sort: 'none' },
    },
  };
}

// ---------------------------------------------------------------------------
// Canvas: latest quake + where every body stood (zodiac sign, R = retrograde)
// ---------------------------------------------------------------------------
function canvasElements() {
  const els = [];
  const scale = { horizontal: 'scale', vertical: 'scale' };
  const box = (left, top, width, height) => ({ left, top, right: 100 - left - width, bottom: 100 - top - height });
  const rect = (name, text, place, opts = {}) => els.push({
    type: 'rectangle', name,
    // 'text' and 'red' are Grafana theme colours: readable in dark and light mode
    config: { text, color: { fixed: opts.color || 'text' }, size: opts.size || 16, align: 'center', valign: 'middle' },
    background: { color: { fixed: opts.bg || 'transparent' } },
    border: { color: { fixed: opts.border || 'transparent' }, width: opts.border ? 1 : 0, radius: 6 },
    constraint: scale, placement: place,
  });
  const field = (f) => ({ mode: 'field', field: f, fixed: '' });
  const fixed = (t) => ({ mode: 'fixed', fixed: t });

  // header row
  rect('Title', field('selection'), box(1, 2, 20, 20), { size: 14, color: 'text' });
  rect('Place', field('place'), box(1, 14, 40, 18), { size: 20 });
  rect('Magnitude label', fixed('Magnitude'), box(43, 2, 12, 12), { size: 12, color: 'text' });
  rect('Magnitude', field('magnitude'), box(43, 12, 12, 20), { size: 26, color: ROSE });
  rect('Depth label', fixed('Tiefe km'), box(56, 2, 12, 12), { size: 12, color: 'text' });
  rect('Depth', field('depth_km'), box(56, 12, 12, 20), { size: 22 });
  rect('Moon phase label', fixed('Mondphase °'), box(69, 2, 12, 12), { size: 12, color: 'text' });
  rect('Moon phase', field('moon_phase_deg'), box(69, 12, 12, 20), { size: 22 });
  rect('Time label', fixed('Zeit (UTC)'), box(82, 2, 17, 12), { size: 12, color: 'text' });
  rect('Time', field('time_utc'), box(82, 12, 17, 20), { size: 14 });

  // body cards: 2 rows x 5
  const symbols = ['☉', '☽', '☿', '♀', '♂', '♃', '♄', '♅', '♆', '♇'];
  const bodies = BODIES.map((name, i) => [name, symbols[i]]);
  bodies.forEach(([name, symbol], i) => {
    const left = 1 + (i % 5) * 19.8;
    const top = i < 5 ? 38 : 69;
    rect(`${name} card`, fixed(''), box(left, top, 18.6, 28), { bg: 'rgba(128,128,128,0.08)', border: 'rgba(128,128,128,0.35)' });
    rect(`${name} label`, fixed(`${symbol} ${DE[name]}`), box(left, top + 2, 18.6, 11), { size: 14, color: 'text' });
    rect(`${name} value`, field(name), box(left, top + 12, 18.6, 14), { size: 18 });
  });
  return els;
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------
/** values: plain strings, or [shown text, value] pairs (the value goes into the SQL, the text is German). */
const custom = (name, label, values, current, description) => {
  const pairs = values.map((v) => (Array.isArray(v) ? v : [v, v]));
  const shown = pairs.find(([, v]) => v === current)[0];
  return {
    type: 'custom', name, label, description, multi: false, includeAll: false,
    query: pairs.map(([t, v]) => (t === v ? v : `${t} : ${v}`)).join(','),
    allowCustomValue: false, // only values from the list – a crafted link must not put its own text into the SQL
    current: { text: shown, value: current },
    options: pairs.map(([text, value]) => ({ text, value, selected: value === current })),
  };
};

// Clicking a quake on the map reopens this dashboard with var-event=<id>, switches $view to the solar
// system (only has an effect in the v2 layout, see dynamic-layout.js) and keeps the other choices.
const QUAKE_LINK = '/d/${__dashboard.uid}?var-event=${__data.fields.event_id}&var-view=solar' +
  '&${ds:queryparam}&${minmag:queryparam}&${body:queryparam}&${orb:queryparam}&${__url_time_range}';

// Correlation finder (query 13): Moon only, see the query's comment and tools/korrelation.js
const CORRELATION_NOTE = 'Kommt eine Mondstellung bei Erdbeben häufiger vor als bei Kontroll-Events (gleicher Ort, zufällige Zeit)? ' +
  '„Unterschied“ = wie viel % mehr oder weniger Beben als per Zufall. z = Abstand vom Zufall: |z| ≥ 2 kommt per Zufall in 1 von 20 Bereichen vor, ' +
  '|z| ≥ 3 in 1 von 370. Bei vielen Bereichen bedeutet ein einzelnes |z| von 2 also wenig. Effekt in einem Zeitraum suchen, dann in einem anderen prüfen. ' +
  'Nachbeben: „Nur Hauptbeben“ lässt ein Beben weg, wenn ein stärkeres innerhalb von 3 Tagen und 300 km war. ' +
  'Nur der Mond: Die Kontroll-Events liegen in den 2 Jahren vor jedem Beben; das ist nur für Dinge fair, die sich in der Zeit oft wiederholen. ' +
  'Ganze Auswertung mit p-Werten und Suche über alles: npm run korrelation.';
// Solid light cell colours (not transparent): Grafana then picks dark text, readable in both themes.
const ROSE_CELL = '#eba3b1';
const AMBER_CELL = '#f3d38a';
const SEA_CELL = '#a9d2de';
// |z| ≥ 3 rose, 2..3 amber: different hue AND strength (red/orange alone is hard to tell apart with
// red-green colour blindness). Tinted cell backgrounds keep the text readable in both themes.
const Z_COLORS = [
  { type: 'range', options: { from: 3, to: null, result: { color: ROSE_CELL, index: 0 } } },
  { type: 'range', options: { from: null, to: -3, result: { color: ROSE_CELL, index: 1 } } },
  { type: 'range', options: { from: 2, to: 3, result: { color: AMBER_CELL, index: 2 } } },
  { type: 'range', options: { from: -3, to: -2, result: { color: AMBER_CELL, index: 3 } } },
];
// "Unterschied": a neutral number, so no red/green "bad/good". Sea tint = fewer quakes, amber tint = more.
const DIFF_TINT = { mode: 'absolute', steps: [{ color: SEA_CELL, value: null }, { color: 'transparent', value: -0.5 }, { color: AMBER_CELL, value: 0.5 }] };
const NO_DATA = 'Noch keine Beben – im Setup „Erdbeben laden“ klicken oder 5 Minuten warten';
const hidden = (name) => ({ matcher: { id: 'byName', options: name }, properties: [{ id: 'custom.hideFrom', value: { viz: true, legend: true, tooltip: false } }] });

const COMPARE_NOTE = 'Rosa = Erdbeben, blau = Kontroll-Events (gleiche Orte, zufällige Zeiten). Nur der Unterschied zwischen beiden zählt.';

/**
 * @param {{dsUid?:string, dsName?:string, uid?:string, title?:string, tablePrefix?:string}} [opts]
 *   dsUid/dsName: data source preselected in the $ds variable;
 *   uid/title: one dashboard per person when several people share a Grafana;
 *   tablePrefix: this person's tables, e.g. "anna_" -> anna_events (see shared/tables.js).
 */
function buildDashboard({ dsUid, dsName, uid = 'planeten-erdbeben', title = 'Planeten & Erdbeben', tablePrefix } = {}) {
const prefix = normalizePrefix(tablePrefix);
const Q = Object.fromEntries(Object.entries(loadQueries()).map(([k, sql]) => [k, withPrefix(sql, prefix)]));
const dashboard = {
  uid,
  title,
  tags: ['erdbeben', 'planeten'],
  timezone: 'utc',
  editable: true,
  refresh: '5m',
  time: { from: 'now-2y', to: 'now' },
  schemaVersion: 39,
  templating: { list: [
    { type: 'datasource', name: 'ds', label: 'Datenquelle', query: 'mysql', hide: 0,
      ...(dsUid ? { current: { text: dsName || dsUid, value: dsUid } } : {}) },
    custom('minmag', 'Mindest-Magnitude', ['4.5', '5', '6', '7'], '4.5'),
    custom('body', 'Himmelskörper', BODIES.map((b) => [DE[b], b]), 'Moon'),
    custom('orb', 'Orbis °', ['1', '2', '4', '8'], '8'),
    { ...custom('metric', 'Zusammenhang', [['Mondphase', 'moon-phase'], ['Mondhöhe über der Bebenregion', 'moon-altitude'], ['Mondentfernung', 'moon-distance']], 'moon-phase'), hide: 0 },
    custom('step', 'Schritt °', ['15', '30', '45', '60'], '30'),
    { ...custom('aftershocks', 'Nachbeben', [['Nur Hauptbeben', 'main'], ['Alle Beben', 'keep']], 'main'), hide: 0 },
    // hidden; set by the map's data link. Empty = latest quake (queries 6 and 10)
    { type: 'textbox', name: 'event', label: 'Gewähltes Beben', query: '', current: { text: '', value: '' }, hide: 2 },
    // Earth map or solar system. Hidden here (side by side); grafana/dynamic-layout.js shows it and
    // hides one of the two rows, where Grafana supports dynamic dashboards.
    { ...custom('view', 'Ansicht', [['Erdkarte', 'earth'], ['Sonnensystem', 'solar']], 'earth'), hide: 2 },
  ] },
  links: [{
    type: 'link', title: 'Neuestes Beben', icon: 'sync', tooltip: 'Wieder den Himmel beim neuesten Erdbeben zeigen',
    url: `/d/${uid}?var-event=&\${ds:queryparam}&\${minmag:queryparam}&\${body:queryparam}&\${orb:queryparam}&\${view:queryparam}`,
    keepTime: true, includeVars: false, targetBlank: false, asDropdown: false, tags: [],
  }],
  panels: [
    {
      id: 1, type: 'stat', title: 'Pipeline', gridPos: { x: 0, y: 0, w: 24, h: 4 }, datasource: DS, targets: [target(Q[7])],
      description: 'Events in der Datenbank. „warten“ = Node-RED hat die Planetenpositionen noch nicht berechnet (astronomy-engine).',
      fieldConfig: { defaults: { color: { mode: 'fixed', fixedColor: 'text' }, noValue: '0' }, overrides: [
        { matcher: { id: 'byName', options: 'quakes' }, properties: [{ id: 'displayName', value: 'Erdbeben' }] },
        { matcher: { id: 'byName', options: 'controls' }, properties: [{ id: 'displayName', value: 'Kontrollen' }] },
        { matcher: { id: 'byName', options: 'pending' }, properties: [{ id: 'displayName', value: 'warten' }, { id: 'thresholds', value: { mode: 'absolute', steps: [{ color: 'green', value: null }, { color: 'orange', value: 1 }] } }, { id: 'color', value: { mode: 'thresholds' } }] }] },
      options: { reduceOptions: { calcs: ['lastNotNull'], fields: '', values: false }, colorMode: 'value', graphMode: 'none', textMode: 'value_and_name', justifyMode: 'center', orientation: 'vertical' },
    },
    {
      id: 2, type: 'canvas', title: 'Himmel beim gewählten Erdbeben (sonst beim neuesten)', gridPos: { x: 0, y: 4, w: 24, h: 10 }, datasource: DS, targets: [target(Q[6])],
      description: 'Tierkreis-Stellung jedes Himmelskörpers, als das gewählte Beben passierte. Ein Beben auf der Karte anklicken, um es zu wählen; ' +
        '„Neuestes Beben“ (oben rechts) springt zurück zum jüngsten. R = rückläufig.',
      fieldConfig: { defaults: { mappings: signTextMappings, noValue: NO_DATA }, overrides: [] },
      options: { inlineEditing: true, showAdvancedTypes: true, panZoom: false, infinitePan: false, root: {
        type: 'frame', name: 'Element root', elements: canvasElements(),
        background: { color: { fixed: 'transparent' } }, border: { color: { fixed: 'dark-green' } },
        constraint: { horizontal: 'left', vertical: 'top' }, placement: {},
      } },
    },
    {
      id: 3, type: 'geomap', title: 'Erdbeben (M ≥ $minmag)', gridPos: { x: 0, y: 14, w: 14, h: 14 }, datasource: DS,
      targets: [target(Q[1]), { ...target(Q[8]), refId: 'B' }, { ...target(Q[10]), refId: 'C' }],
      description: 'Punkte: Erdbeben (je stärker, desto röter). Blaue Linien: Grenzen der tektonischen Platten (PB2002, von Node-RED geladen). ' +
        'Weißer Ring: das Beben, das oben im Himmel-Panel gezeigt wird. Ein Beben anklicken, dann „Himmel bei diesem Beben zeigen“.',
      fieldConfig: { defaults: { color: { mode: 'continuous-YlRd' }, decimals: 1,
        links: [{ title: 'Himmel bei diesem Beben zeigen', url: QUAKE_LINK, oneClick: true }] }, overrides: [
        { matcher: { id: 'byName', options: 'event_id' }, properties: [{ id: 'displayName', value: 'Event-ID' }, { id: 'decimals', value: 0 }] },
        { matcher: { id: 'byName', options: 'time' }, properties: [{ id: 'displayName', value: 'Zeit' }] },
        { matcher: { id: 'byName', options: 'place' }, properties: [{ id: 'displayName', value: 'Ort' }] },
        { matcher: { id: 'byName', options: 'magnitude' }, properties: [{ id: 'displayName', value: 'Magnitude' }] },
        { matcher: { id: 'byName', options: 'depth_km' }, properties: [{ id: 'displayName', value: 'Tiefe km' }] },
        { matcher: { id: 'byName', options: 'moon_phase_deg' }, properties: [{ id: 'displayName', value: 'Mondphase °' }] },
      ] },
      options: {
        view: { id: 'zero', lat: 0, lon: 0, zoom: 1, allLayers: true },
        controls: { showZoom: true, mouseWheelZoom: true, showAttribution: true },
        tooltip: { mode: 'details' },
        // not 'default': that loads CARTO tiles, which show "API key required" without a key
        basemap: { type: 'osm-standard', name: 'Basemap', config: {} },
        layers: [{
          type: 'markers', name: 'Plattengrenzen', tooltip: false,
          filterData: { id: 'byRefId', options: 'B' },
          location: { mode: 'coords', latitude: 'latitude', longitude: 'longitude' },
          config: { showLegend: false, style: {
            size: { fixed: 1, min: 1, max: 1 },
            color: { fixed: PLATE_COLOR },
            opacity: 0.8, symbol: { mode: 'fixed', fixed: 'img/icons/marker/circle.svg' },
          } },
        }, {
          type: 'markers', name: 'Erdbeben', tooltip: true,
          filterData: { id: 'byRefId', options: 'A' },
          location: { mode: 'coords', latitude: 'latitude', longitude: 'longitude' },
          config: { showLegend: true, style: {
            size: { field: 'magnitude', fixed: 5, min: 3, max: 18 },
            color: { field: 'magnitude', fixed: 'dark-red' },
            opacity: 0.6, symbol: { mode: 'fixed', fixed: 'img/icons/marker/circle.svg' },
          } },
        }, {
          type: 'markers', name: 'Gewähltes Beben', tooltip: false,
          filterData: { id: 'byRefId', options: 'C' },
          location: { mode: 'coords', latitude: 'latitude', longitude: 'longitude' },
          config: { showLegend: false, style: {
            size: { fixed: 24 }, color: { fixed: 'white' }, opacity: 0.45, lineWidth: 3,
            symbol: { mode: 'fixed', fixed: 'img/icons/marker/circle.svg' },
          } },
        }],
      },
    },
    {
      id: 9, type: ECHARTS_PLUGIN, title: 'Sonnensystem beim gewählten Beben', gridPos: { x: 14, y: 14, w: 10, h: 14 },
      datasource: DS, targets: [target(Q[11]), { ...target(Q[12]), refId: 'B' }],
      description: 'Die Planeten um die Sonne, als das gewählte Beben passierte, von oben gesehen (Norden oben). ' +
        'Winkel = Länge von der Sonne aus gesehen. Nicht maßstäblich: Jede Bahn hat ihren eigenen Ring; echte Abstände im Tooltip. ' +
        'Gestrichelte Linie: von der Erde zum gewählten Himmelskörper (${body:text}), die Richtung, in der wir ihn sehen. Planet anklicken, um ihn zu wählen. ' +
        'Braucht das Plugin Business Charts; Code in grafana/solar-system.echarts.js.',
      options: { editorMode: 'code', getOption: readAsset('grafana/solar-system.echarts.js'), renderer: 'canvas', map: 'none' },
    },
    {
      id: 8, type: 'barchart', title: 'Erdbeben pro tektonischer Platte (M ≥ $minmag)', gridPos: { x: 16, y: 28, w: 8, h: 10 },
      datasource: DS, targets: [target(Q[9])],
      description: 'Zahl der Beben im Zeitraum auf jeder Platte (die 15 mit den meisten). ' +
        'Die meisten Beben passieren, wo Platten aneinanderstoßen; Platten mit langen, aktiven Grenzen liegen vorn.',
      fieldConfig: { defaults: { decimals: 0, min: 0, color: { mode: 'fixed', fixedColor: QUAKE_COLOR }, custom: { fillOpacity: 80, lineWidth: 0 } },
        overrides: [{ matcher: { id: 'byName', options: 'quakes' }, properties: [{ id: 'displayName', value: 'Erdbeben' }] }] },
      options: {
        xField: 'plate', orientation: 'horizontal', groupWidth: 0.75, barWidth: 0.8, showValue: 'auto', stacking: 'none',
        xTickLabelRotation: 0, legend: { showLegend: false, displayMode: 'list', placement: 'bottom' },
        tooltip: { mode: 'single', sort: 'none' },
      },
    },
    barChart(4, 'Mondphase: Erdbeben vs. Kontrolle', COMPARE_NOTE, Q[2], 'phase', { x: 0, y: 28, w: 8, h: 10 }, { rotate: -45 }),
    barChart(5, 'Tierkreiszeichen von ${body:text}: Erdbeben vs. Kontrolle', COMPARE_NOTE, Q[3], 'sign', { x: 8, y: 28, w: 8, h: 10 }, { rotate: -45 }),
    barChart(6, 'Mond über / unter dem Horizont am Bebenort', COMPARE_NOTE, Q[5], 'moon', { x: 0, y: 38, w: 8, h: 10 }),
    {
      id: 7, type: 'table', title: 'Aspekte mit dem größten Unterschied (Orbis ≤ $orb°)', gridPos: { x: 8, y: 38, w: 16, h: 10 }, datasource: DS, targets: [target(Q[4])],
      description: 'Anteil der Events mit diesem Aspekt. Nur Aspekte, die mindestens 30-mal vorkommen. Bei so vielen Aspekten sind einige Unterschiede schon per Zufall zu erwarten.',
      fieldConfig: { defaults: { decimals: 1, noValue: NO_DATA }, overrides: [
        { matcher: { id: 'byName', options: 'body_a' }, properties: [{ id: 'displayName', value: 'Körper 1' }, { id: 'mappings', value: [valueMapping(BODIES)] }] },
        { matcher: { id: 'byName', options: 'aspect' }, properties: [{ id: 'displayName', value: 'Aspekt' }, { id: 'mappings', value: [valueMapping(['conjunction', 'sextile', 'square', 'trine', 'opposition'])] }] },
        { matcher: { id: 'byName', options: 'body_b' }, properties: [{ id: 'displayName', value: 'Körper 2' }, { id: 'mappings', value: [valueMapping(BODIES)] }] },
        ...comparisonOverrides,
        { matcher: { id: 'byName', options: 'control_pct' }, properties: [{ id: 'displayName', value: 'Kontrolle' }] },
        { matcher: { id: 'byRegexp', options: '.*_pct' }, properties: [{ id: 'unit', value: 'percent' }] },
        { matcher: { id: 'byName', options: 'diff_pct' }, properties: [
          { id: 'displayName', value: 'Unterschied' },
          { id: 'thresholds', value: DIFF_TINT }, { id: 'color', value: { mode: 'thresholds' } },
          { id: 'custom.cellOptions', value: { type: 'color-background', mode: 'basic' } }] },
        { matcher: { id: 'byName', options: 'n' }, properties: [{ id: 'displayName', value: 'Anzahl' }, { id: 'decimals', value: 0 }] },
      ] },
      options: { showHeader: true, cellHeight: 'sm' },
    },
    {
      ...barChart(10, 'Zusammenhang-Finder: ${metric:text} (M ≥ $minmag, ${aftershocks:text})', CORRELATION_NOTE, Q[13], 'bin', { x: 0, y: 48, w: 12, h: 11 }, { rotate: -45 }),
      fieldConfig: { defaults: { unit: 'percent', decimals: 1, min: 0, custom: { fillOpacity: 80, lineWidth: 0 } },
        overrides: [...comparisonOverrides, hidden('diff_pct'), hidden('quakes'), hidden('z')] },
    },
    {
      id: 11, type: 'table', title: 'Zusammenhang-Finder: Zahlen (${metric:text}, Schritte von ${step}°)', gridPos: { x: 12, y: 48, w: 12, h: 11 },
      datasource: DS, targets: [target(Q[13])], description: CORRELATION_NOTE,
      fieldConfig: { defaults: { decimals: 1 }, overrides: [
        ...comparisonOverrides,
        { matcher: { id: 'byName', options: 'bin' }, properties: [{ id: 'displayName', value: 'Bereich' }] },
        { matcher: { id: 'byName', options: 'quakes_pct' }, properties: [{ id: 'unit', value: 'percent' }] },
        { matcher: { id: 'byName', options: 'control_pct' }, properties: [{ id: 'unit', value: 'percent' }, { id: 'displayName', value: 'Kontrolle' }] },
        { matcher: { id: 'byName', options: 'diff_pct' }, properties: [{ id: 'displayName', value: 'Unterschied' }, { id: 'unit', value: 'percent' }, { id: 'decimals', value: 0 },
          { id: 'thresholds', value: DIFF_TINT }, { id: 'color', value: { mode: 'thresholds' } },
          { id: 'custom.cellOptions', value: { type: 'color-background', mode: 'basic' } }] },
        { matcher: { id: 'byName', options: 'quakes' }, properties: [{ id: 'displayName', value: 'Beben' }, { id: 'decimals', value: 0 }] },
        // |z| < 2 stays neutral (no colour), 2..3 amber, >= 3 rose
        { matcher: { id: 'byName', options: 'z' }, properties: [
          { id: 'mappings', value: Z_COLORS },
          { id: 'thresholds', value: { mode: 'absolute', steps: [{ color: 'transparent', value: null }] } },
          { id: 'custom.cellOptions', value: { type: 'color-background' } }] },
      ] },
      options: { showHeader: true, cellHeight: 'sm' },
    },
  ],
};

return dashboard;
}

/** Upload (create or overwrite) the dashboard. auth = {token} or {user, password}. */
async function uploadDashboard(grafanaUrl, auth, dashboard) {
  const base = grafanaUrl.replace(/\/$/, '');
  const res = await fetch(`${base}/api/dashboards/db`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: grafanaAuthHeader(auth) },
    body: JSON.stringify({ dashboard, overwrite: true, message: 'Planeten-Erdbeben setup' }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Dashboard upload failed: HTTP ${res.status} ${body.message || JSON.stringify(body)}`);
  return `${base}${body.url}`;
}

function grafanaAuthHeader({ token, user, password }) {
  return token ? `Bearer ${token}` : 'Basic ' + Buffer.from(`${user}:${password}`).toString('base64');
}

module.exports = { buildDashboard, uploadDashboard, grafanaAuthHeader, DASHBOARD_UID: 'planeten-erdbeben', ECHARTS_PLUGIN };

if (require.main === module) {
  const fs = require('node:fs');
  const path = require('node:path');
  const dashboard = buildDashboard({ dsUid: process.env.GRAFANA_DS_UID, tablePrefix: process.env.TABLE_PREFIX });
  const outFile = path.join(__dirname, 'dashboard.json');
  fs.writeFileSync(outFile, JSON.stringify(dashboard, null, 2) + '\n');
  console.log(`Wrote ${outFile} (${dashboard.panels.length} panels)`);
  if (process.env.GRAFANA_URL) {
    const auth = { token: process.env.GRAFANA_TOKEN, user: process.env.GRAFANA_USER, password: process.env.GRAFANA_PASSWORD };
    uploadDashboard(process.env.GRAFANA_URL, auth, dashboard)
      .then((url) => console.log(`Uploaded: ${url}`))
      .catch((e) => { console.error(e.message); process.exit(1); });
  }
}
