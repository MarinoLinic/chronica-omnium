import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { focusedScenePeriods, sceneCollections, sceneImageUrl, scenePeriods, sceneWidths } from '../src/utils/period-scenes.js';
import { compilePeriodScenes } from '../scripts/lib/period-scenes.mjs';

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

test('date-linked galleries favor human history or the deepest available geological period', () => {
  const periods = scenePeriods(scales, 2026);
  const at = year => periods.filter(period => year >= period.start && year <= period.end);
  const modern = focusedScenePeriods(at(1781), 1781).map(period => period.id);
  assert.ok(modern.includes('18th-century'));
  assert.ok(modern.includes('anthropologic-early-modern-period'));
  assert.ok(!modern.includes('anthropologic-recorded-history'));
  assert.ok(!modern.includes('geologic-phanerozoic'));
  assert.ok(!modern.includes('geologic-holocene'));

  const deep = focusedScenePeriods(at(-385_000_000), -385_000_000).map(period => period.id);
  assert.ok(deep.includes('geologic-devonian'));
  assert.ok(!deep.includes('geologic-paleozoic'));
  assert.ok(!deep.includes('geologic-phanerozoic'));
});

test('a cross-listed scene has a single photo gallery and remains linked by relevant periods', () => {
  const collections = sceneCollections({
    galleries: { eon: ['waters', 'outcrop'], era: ['outcrop'], epoch: ['waters'] },
    scenes: { waters: { primaryPeriod: 'eon' }, outcrop: { primaryPeriod: 'era' } },
  });
  assert.deepEqual(collections.eon.own.map(scene => scene.id), ['waters']);
  assert.deepEqual(collections.eon.related.map(scene => scene.id), ['outcrop']);
  assert.deepEqual(collections.era.own.map(scene => scene.id), ['outcrop']);
  assert.deepEqual(collections.epoch.own, []);
  assert.equal(collections.epoch.related[0].primaryPeriod, 'eon');
});

test('the reader manifest replaces full checksums with a changing image revision', () => {
  const sizes = Object.fromEntries(sceneWidths.map(width => [width, { sha256: `hash-${width}` }]));
  const source = { scenes: { ice: { title: 'Ice', sizes } }, galleries: { age: ['ice'] } };
  const first = compilePeriodScenes(source).scenes.ice;
  assert.equal(first.title, 'Ice');
  assert.ok(!Object.hasOwn(first, 'sizes'));
  assert.match(sceneImageUrl({ id: 'ice', ...first }, 960), /^\/media\/period-scenes\/ice-960\.webp\?v=[a-f0-9]{12}$/);
  sizes[960].sha256 = 'new-bytes';
  assert.notEqual(first.imageVersion, compilePeriodScenes(source).scenes.ice.imageVersion);
});
