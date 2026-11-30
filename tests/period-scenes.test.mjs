import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { scenePeriods } from '../src/utils/period-scenes.js';

const scales = JSON.parse(await readFile(new URL('../data/reference/time-scales.json', import.meta.url), 'utf8'));

test('the scene index includes nested periods, speculative bins and contiguous guide centuries', () => {
  const periods = scenePeriods(scales, 2026);
  const names = new Map(periods.map(period => [period.id, period]));
  assert.equal(names.size, periods.length, 'period URLs must be unique');
  assert.equal(names.get('geologic-devonian').type, 'Period');
  assert.equal(names.get('geologic-holocene').end, 2026);
  assert.equal(names.get('anthropologic-far-future').speculative, true);
  for (const [kind, nodes] of Object.entries(scales.time_scale)) {
    function count(branch) {
      return branch.reduce((total, node) => total + 1 + count(node.sub || []), 0);
    }
    assert.equal(periods.filter(period => period.kind === kind).length, count(nodes));
  }
  assert.equal(names.get('1st-century-bce').start, -100);
  assert.equal(names.get('1st-century-bce').end, -1);
  assert.equal(names.get('1st-century').start, 1);
  assert.equal(names.get('1st-century').end, 100);
  assert.equal(names.get('17th-century').start, 1601);
  assert.equal(names.get('17th-century').end, 1700);
});
