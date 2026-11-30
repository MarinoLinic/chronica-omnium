import { readFile } from 'node:fs/promises';
import { sceneImagePath, scenePeriods, sceneWidths } from '../../src/utils/period-scenes.js';
import { at, hash, json } from './catalog.mjs';
import { imageExtension } from './wikimedia.mjs';

const isId = value => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const isSource = source => typeof source?.title === 'string' && source.title.trim() && /^https:\/\//.test(source.url);
const isCoordinate = point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite) &&
  Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 90;

async function validateLocations(scenes, periods) {
  const manifest = await json(at('data/reference/period-scene-locations.json'));
  const errors = [];
  if (manifest.schemaVersion !== 1 || !manifest.maps?.['present-day'] || !manifest.locations) {
    return [{ id: 'period-scene-locations', message: 'Invalid scene location manifest' }];
  }
  for (const [id, map] of Object.entries(manifest.maps)) {
    try {
      if (!isId(id) || !isSource(map?.source) ||
          (map.ageMa != null && (!Number.isFinite(map.ageMa) || map.ageMa <= 0)) ||
          (map.ageKa != null && (!Number.isFinite(map.ageKa) || map.ageKa <= 0)) ||
          (map.ageMa != null && map.ageKa != null)) {
        throw new Error('Invalid scene basemap metadata');
      }
      const bytes = await readFile(at('public/media/period-maps', `${id}.json`));
      const geometry = JSON.parse(bytes);
      if (hash(bytes) !== map.sha256 || ![geometry.land, geometry.path].some(path => typeof path === 'string' && path.length) ||
          (map.ageMa != null && geometry.ageMa !== map.ageMa) ||
          (map.ageKa != null && geometry.ageYearsBP !== map.ageKa * 1000)) {
        throw new Error('Invalid scene basemap geometry, age or checksum');
      }
    } catch (error) {
      errors.push({ id, message: error.code === 'ENOENT' ? 'Missing scene basemap' : error.message });
    }
  }
  for (const [id, climate] of Object.entries(manifest.climates || {})) {
    try {
      const period = periods.get(id);
      const year = climate?.ageMa * -1e6;
      if (!isId(climate?.assetId) || !isSource(climate.source) || !period ||
          !Number.isFinite(year) || year < period.start || year > period.end ||
          !Array.isArray(climate.legend) || climate.legend[0]?.id !== 'water') {
        throw new Error('Invalid climate model metadata');
      }
      const bytes = await readFile(at('public/media/period-maps', `${climate.assetId}.json`));
      const geometry = JSON.parse(bytes);
      if (hash(bytes) !== climate.sha256 || geometry.ageMa !== climate.ageMa || typeof geometry.land !== 'string' ||
          climate.legend.slice(1).some(item => typeof geometry.layers?.[item.id] !== 'string')) {
        throw new Error('Invalid climate model geometry, age or checksum');
      }
    } catch (error) {
      errors.push({ id, message: error.code === 'ENOENT' ? 'Missing climate model' : error.message });
    }
  }
  for (const [id, overview] of Object.entries(manifest.overviews || {})) {
    try {
      const period = periods.get(id);
      const year = overview?.ageMa * -1e6;
      if (!isId(overview?.assetId) || !isSource(overview.source) || !period ||
          !Number.isFinite(year) || year < period.start || year > period.end ||
          ![overview.width, overview.height].every(value => Number.isSafeInteger(value) && value > 0) ||
          !Array.isArray(overview.legend) || !overview.legend.length) {
        throw new Error('Invalid scene overview metadata');
      }
      const bytes = await readFile(at('public/media/period-maps', `${overview.assetId}.webp`));
      if (hash(bytes) !== overview.sha256 || imageExtension(bytes) !== 'webp') throw new Error('Invalid scene overview checksum');
    } catch (error) {
      errors.push({ id, message: error.code === 'ENOENT' ? 'Missing scene overview' : error.message });
    }
  }
  for (const [id, location] of Object.entries(manifest.locations)) {
    if (!Object.hasOwn(scenes, id) || !Object.hasOwn(manifest.maps, location?.map) ||
        !isCoordinate(location.coordinates) ||
        (location.modernCoordinates != null && !isCoordinate(location.modernCoordinates)) ||
        !['site', 'area', 'region'].includes(location.precision) ||
        !isSource(location.source)) {
      errors.push({ id, message: 'Invalid scene location or basemap reference' });
    }
  }
  return errors;
}

export function compilePeriodScenes(manifest) {
  const scenes = Object.fromEntries(Object.entries(manifest.scenes).map(([id, { sizes, ...scene }]) => [
    id, { ...scene, imageVersion: hash(sceneWidths.map(width => sizes[width].sha256).join('')).slice(0, 12) },
  ]));
  return { galleries: manifest.galleries, scenes, replacements: manifest.replacements || {} };
}

export async function validatePeriodScenes(scales, manifest) {
  const periods = new Map(scenePeriods(scales).map(period => [period.id, period]));
  const errors = [];
  const error = (id, message) => { errors.push({ id, message }); };
  if (manifest.schemaVersion !== 1 || !manifest.galleries || !manifest.scenes) {
    return [{ id: 'period-scenes', message: 'Invalid period scene manifest' }];
  }
  for (const [from, to] of Object.entries(manifest.replacements || {})) {
    if (!isId(from) || Object.hasOwn(manifest.scenes, from) || !Object.hasOwn(manifest.scenes, to)) {
      error(from, 'Scene replacement must link a retired ID to a published scene');
    }
  }
  const used = new Set();
  for (const [id, sceneIds] of Object.entries(manifest.galleries)) {
    const period = periods.get(id);
    if (!period || !Array.isArray(sceneIds) || !sceneIds.length || new Set(sceneIds).size !== sceneIds.length) {
      error(id, 'Invalid period gallery');
      continue;
    }
    for (const sceneId of sceneIds) {
      used.add(sceneId);
      const scene = manifest.scenes[sceneId];
      if (!scene || scene.year < period.start || scene.year > period.end) {
        error(id, `Scene ${sceneId} is missing or falls outside the period`);
      }
    }
  }
  for (const [id, scene] of Object.entries(manifest.scenes)) {
    if (!isId(id) || !used.has(id) || !scene) {
      error(id, 'Invalid or unused period scene ID');
      continue;
    }
    if (!Number.isSafeInteger(scene.year) || scene.year === 0 || !manifest.galleries[scene.primaryPeriod]?.includes(id) ||
        !['title', 'place', 'date', 'alt', 'caption'].every(key => typeof scene[key] === 'string' && scene[key].trim()) ||
        !isSource(scene.source)) {
      error(id, 'Scene needs a year, caption, image description and a source');
    }
    for (const width of sceneWidths) {
      const expected = scene.sizes?.[width];
      try {
        const bytes = await readFile(at('public', sceneImagePath(id, width).slice(1)));
        if (imageExtension(bytes) !== 'webp' || bytes.length !== expected?.bytes || hash(bytes) !== expected?.sha256) {
          error(id, `Invalid ${width}px scene image, size or checksum`);
        }
      } catch {
        error(id, `Missing ${width}px scene image`);
      }
    }
  }
  return errors.concat(await validateLocations(manifest.scenes, periods));
}
