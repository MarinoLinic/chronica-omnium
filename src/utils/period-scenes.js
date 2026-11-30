import { centuryLabel, FIRST_GUIDE_CENTURY_YEAR, scaleNodes } from './time-scales.js';

export const scenePeriodGroups = [
  ['geologic', 'Geological time'],
  ['climatic', 'Climate'],
  ['archeological', 'Archaeological ages'],
  ['anthropologic', 'Human periods'],
  ['century', 'Centuries'],
];

export function scenePeriodId(kind, name) {
  const slug = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return kind === 'century' ? slug : `${kind}-${slug}`;
}

export function scenePeriods(scales, viewerYear = new Date().getFullYear()) {
  const named = scenePeriodGroups.slice(0, -1).flatMap(([kind]) =>
    scaleNodes(scales, kind, viewerYear, { includeSpeculative: true }).map(period => ({
      ...period,
      id: scenePeriodId(kind, period.name),
    }))
  );
  const centuries = [];
  for (let start = FIRST_GUIDE_CENTURY_YEAR; start <= viewerYear; start += 100) {
    if (start === 0) start = 1;
    const name = centuryLabel(start);
    centuries.push({
      id: scenePeriodId('century', name),
      kind: 'century',
      name,
      start,
      end: start + 99,
      depth: 0,
    });
  }
  return [...named, ...centuries];
}

export function focusedScenePeriods(periods, year) {
  const human = periods.filter(period => ['century', 'anthropologic', 'archeological'].includes(period.kind));
  if (human.length && year >= FIRST_GUIDE_CENTURY_YEAR) {
    const named = human.filter(period => period.kind === 'anthropologic');
    const depth = Math.max(...named.map(period => period.depth));
    return human.filter(period => period.kind !== 'anthropologic' || period.depth === depth);
  }
  const geologicalDepth = Math.max(...periods.filter(period => period.kind === 'geologic').map(period => period.depth));
  return periods.filter(period => period.kind !== 'geologic' || period.depth === geologicalDepth);
}

export function sceneCollections({ galleries, scenes }) {
  return Object.fromEntries(Object.entries(galleries).map(([periodId, ids]) => {
    const own = [], related = [];
    for (const id of ids) {
      const scene = { id, ...scenes[id] };
      (scene.primaryPeriod === periodId ? own : related).push(scene);
    }
    return [periodId, { own, related }];
  }));
}

export const sceneWidths = [120, 240, 640, 960, 1440];
export const sceneImagePath = (id, width) => `/media/period-scenes/${id}-${width}.webp`;
export const sceneImageUrl = (scene, width) => `${sceneImagePath(scene.id, width)}?v=${scene.imageVersion}`;
export const sceneImageSet = (scene, widths) => widths.map(width => `${sceneImageUrl(scene, width)} ${width}w`).join(', ');
