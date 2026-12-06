// ESLint (flat config). Only the "recommended" rules: they catch real mistakes
// (undefined variables, unreachable code, typos), not style. Style is Prettier's job.
import js from '@eslint/js';
import globals from 'globals';

export default [
  {
    // Built files, copies and the students' own practice folders are not checked.
    ignores: ['node_modules/', '.venv/', 'venv/', 'dist/', 'backup/', '*-uebungen/', 'node-red/data/', 'praesentation/'],
  },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
      globals: { ...globals.node },
    },
    rules: {
      // Unused function arguments are often part of an API (req, res, next) – only flag variables.
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
    },
  },
  {
    files: ['**/*.mjs', 'eslint.config.mjs'],
    languageOptions: { sourceType: 'module' },
  },
  {
    // Node-RED function nodes: Node-RED itself provides msg, node, env, flow, global and context.
    files: ['node-red/functions/**/*.js'],
    languageOptions: {
      parserOptions: { ecmaFeatures: { globalReturn: true } },
      globals: { msg: 'writable', node: 'readonly', env: 'readonly', flow: 'readonly', global: 'readonly', context: 'readonly' },
    },
  },
  {
    // Code that runs in the browser (UI scripts) and Node-RED function nodes.
    files: ['**/ui/**/*.js', '**/ui/**/*.mjs'],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    // ECharts code that Grafana's Business Charts panel runs; the panel provides "context".
    files: ['grafana/*.echarts.js'],
    languageOptions: { globals: { ...globals.browser, context: 'readonly' } },
  },
  {
    // compute-sky.js is glued below src/planets.js by the flow builder, so computeSky exists at runtime.
    files: ['node-red/functions/compute-sky.js'],
    languageOptions: { globals: { computeSky: 'readonly' } },
  },
  {
    // Exercise files start as empty stubs on purpose – the students fill them in.
    files: ['lernen/**/uebung*.js'],
    rules: { 'no-unused-vars': 'off' },
  },
];
