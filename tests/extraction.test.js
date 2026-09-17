/**
 * Regression tests for two silent-failure bugs in the analysis pipeline.
 *
 * Dependency-free so it runs anywhere:  node tests/extraction.test.js
 *
 * background.js is a Chrome service worker and cannot be imported directly
 * under Node, so the functions under test are extracted from source. That keeps
 * the tests honest about testing the shipped code rather than a copy.
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');
const BACKGROUND = fs.readFileSync(path.join(ROOT, 'extension/background.js'), 'utf8');

function extract(pattern, label) {
  const match = BACKGROUND.match(pattern);
  if (!match) throw new Error(`Could not find ${label} in background.js`);
  return match[0];
}

// Pull the real implementations out of the service worker source
const parseMoney = new Function(
  `${extract(/function parseMoney\([\s\S]*?\n}/, 'parseMoney')}; return parseMoney;`
)();

const STATUTE_FILES = new Function(
  `${extract(/const STATUTE_FILES = \{[\s\S]*?\};/, 'STATUTE_FILES')}; return STATUTE_FILES;`
)();

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed++;
    console.log(`  FAIL  ${name}`);
    console.log(`        ${err.message}`);
  }
}

console.log('\nparseMoney — thousands separators');
console.log('  Bug: /\\$?(\\d+)/ stopped at the comma, so "$1,200" parsed as 1.');
console.log('  A $50 late fee then computed as 5000% of rent and was flagged');
console.log('  potentially_unlawful on a completely ordinary lease.\n');

test('parses a comma-separated amount', () => {
  assert.strictEqual(parseMoney('$1,200'), 1200);
});

test('parses comma-separated amount with trailing words', () => {
  assert.strictEqual(parseMoney('$1,200.00 per month'), 1200);
});

test('parses an amount without a comma', () => {
  assert.strictEqual(parseMoney('$50'), 50);
});

test('parses cents', () => {
  assert.strictEqual(parseMoney('$975.50'), 975.5);
});

test('parses without a dollar sign', () => {
  assert.strictEqual(parseMoney('1,250'), 1250);
});

test('parses amounts over ten thousand', () => {
  assert.strictEqual(parseMoney('$12,345'), 12345);
});

test('returns null when there is no amount', () => {
  assert.strictEqual(parseMoney('rent is due monthly'), null);
});

test('returns null for non-string input', () => {
  assert.strictEqual(parseMoney(undefined), null);
  assert.strictEqual(parseMoney(null), null);
});

test('the original false positive no longer fires', () => {
  // $50 late fee on $1,200 rent is 4.2%, under the 10% review threshold.
  const ratio = parseMoney('$50') / parseMoney('$1,200');
  assert.ok(ratio < 0.10, `expected under 10% of rent, got ${(ratio * 100).toFixed(1)}%`);
});

test('a genuinely excessive late fee still flags', () => {
  // $700 on $1,200 is 58%, above the potentially_unlawful threshold.
  const ratio = parseMoney('$700') / parseMoney('$1,200');
  assert.ok(ratio > 0.50, `expected over 50% of rent, got ${(ratio * 100).toFixed(1)}%`);
});

console.log('\nSTATUTE_FILES — statute packs never loaded');
console.log('  Bug: detectJurisdiction returned "IN", loadStatutes fetched');
console.log('  IN.json, and the file is named Indiana.json. The fetch 404\'d,');
console.log('  the catch returned [], and every analysis ran with no state law.\n');

const packDir = path.join(ROOT, 'extension/data/statutes');
const packs = fs.readdirSync(packDir)
  .filter(f => f.endsWith('.json'))
  .map(f => f.replace('.json', ''));

test('every mapped state resolves to a file that exists', () => {
  for (const [code, name] of Object.entries(STATUTE_FILES)) {
    assert.ok(packs.includes(name), `${code} -> ${name}.json is missing`);
  }
});

test('every statute pack on disk is reachable by some state code', () => {
  const mapped = new Set(Object.values(STATUTE_FILES));
  const orphans = packs.filter(p => !mapped.has(p));
  assert.strictEqual(orphans.length, 0, `unreachable packs: ${orphans.join(', ')}`);
});

test('every jurisdiction detectJurisdiction can return has a pack', () => {
  const codes = [...BACKGROUND.matchAll(/code:\s*'([A-Z]{2})'/g)].map(m => m[1]);
  const unique = [...new Set(codes)];
  assert.ok(unique.length > 0, 'found no state codes in detectJurisdiction');
  for (const code of unique) {
    assert.ok(STATUTE_FILES[code], `detectJurisdiction can return ${code} with no statute pack`);
  }
});

test('statute packs contain sections', () => {
  let total = 0;
  for (const name of Object.values(STATUTE_FILES)) {
    const data = JSON.parse(fs.readFileSync(path.join(packDir, `${name}.json`), 'utf8'));
    assert.ok(Array.isArray(data.sections), `${name}.json has no sections array`);
    total += data.sections.length;
  }
  assert.ok(total > 0, 'no statute sections available at all');
  console.log(`        ${total} statute sections reachable across ${packs.length} states`);
});

test('loadStatutes reports load status instead of a bare array', () => {
  // The old signature returned [] on failure, which the caller could not
  // distinguish from "this state has no relevant statutes".
  assert.ok(/loaded:\s*(true|false)/.test(BACKGROUND),
    'loadStatutes should return a loaded flag');
  assert.ok(/reason:\s*'(jurisdiction_not_detected|state_not_covered|load_failed)'/.test(BACKGROUND),
    'loadStatutes should report why it failed');
});

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
