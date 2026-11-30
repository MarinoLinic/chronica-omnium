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

export const sceneImageUrl = (scene, width) => `/media/period-scenes/${scene.id}-${width}.webp`;
