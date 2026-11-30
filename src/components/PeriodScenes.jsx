import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import timeScales from '../generated/time-scales.json';
import manifest from '../../data/reference/period-scenes.json';
import geography from '../../data/reference/period-scene-locations.json';
import { formatYear } from '../utils/dates.js';
import { sceneImageUrl, scenePeriodGroups, scenePeriods } from '../utils/period-scenes.js';
import SiteHeader from './SiteHeader.jsx';
import PeriodSceneMap from './PeriodSceneMap.jsx';
import '../styles/period-scenes.css';

const periods = scenePeriods(timeScales);
const galleries = Object.fromEntries(Object.entries(manifest.galleries).map(([periodId, scenes]) =>
  [periodId, scenes.map(id => ({ id, ...manifest.scenes[id] }))]
));
const groupName = Object.fromEntries(scenePeriodGroups);
const pathFor = (period, scene) => `/scenes/${period.id}${scene ? `/${scene.id}` : ''}`;
const countLabel = count => `${count} ${count === 1 ? 'scene' : 'scenes'}`;

function periodRange(period) {
  if (period.speculative) return 'Speculative';
  if (period.end <= -1e6) {
    const unit = period.start <= -1e9 ? 1e9 : 1e6;
    const age = year => Number((-year / unit).toPrecision(5)).toLocaleString('en-US');
    return `About ${age(period.start)} to ${age(period.end)} ${unit === 1e9 ? 'billion' : 'million'} years ago`;
  }
  return `${formatYear(period.start)} to ${period.ongoing ? 'present' : formatYear(period.end)}`;
}

function SceneIndex() {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const showAll = params.get('view') === 'all';
  const year = Number(params.get('year'));
  const hasYear = Number.isSafeInteger(year) && year !== 0;
  const filter = query.trim().toLocaleLowerCase();
  const matching = periods.filter(period =>
    (!hasYear || (year >= period.start && year <= period.end)) &&
    (showAll || galleries[period.id]?.length) &&
    [period.name, period.alt_name, groupName[period.kind]].some(text => text?.toLocaleLowerCase().includes(filter))
  );
  const cards = showAll ? [] : matching.filter(period =>
    filter || hasYear || galleries[period.id].some(scene => scene.primaryPeriod === period.id)
  );
  const related = matching.filter(period => !cards.includes(period));

  function setParam(name, value) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      if (value) next.set(name, value);
      else next.delete(name);
      return next;
    }, { replace: true });
  }

  return (
    <>
      <div className="scene-heading">
        <h1>Scenes through time</h1>
        <p>Photographic reconstructions of past landscapes and everyday life.</p>
      </div>
      <div className="scene-filters">
        <input type="search" aria-label="Find a period" placeholder="Find a period…" value={query} onChange={event => setQuery(event.target.value)} />
        <div className="scene-filter-modes" aria-label="Period coverage">
          <button type="button" aria-pressed={!showAll} onClick={() => setParam('view', null)}>With scenes</button>
          <button type="button" aria-pressed={showAll} onClick={() => setParam('view', 'all')}>All periods</button>
        </div>
        {hasYear && <button className="scene-date-filter" type="button" onClick={() => setParam('year', null)} aria-label={`Clear date filter (${formatYear(year)})`}>{formatYear(year)} ×</button>}
      </div>
      {!matching.length && <p role="status" className="scene-empty">
        {filter ? 'No matching periods.' : 'No galleries cover this date yet.'}
        {hasYear && <> <Link to="/scenes">Browse all available galleries</Link></>}
      </p>}
      {cards.length > 0 && (
        <ul className="scene-cards">
          {cards.map(period => {
            const [cover] = galleries[period.id];
            return (
              <li key={period.id}>
                <Link className="scene-card" to={pathFor(period)}>
                  <img
                    src={sceneImageUrl(cover, 640)}
                    srcSet={`${sceneImageUrl(cover, 240)} 240w, ${sceneImageUrl(cover, 640)} 640w`}
                    sizes="(max-width: 760px) calc(50vw - 24px), (max-width: 1200px) calc(50vw - 46px), 554px"
                    width="640" height="427" alt="" loading="lazy"
                  />
                  <span className="scene-card-label">
                    <strong>{period.name}</strong>
                    <small>{countLabel(galleries[period.id].length)}</small>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {!showAll && related.length > 0 && <h2 className="scene-related-heading">Related periods</h2>}
      {scenePeriodGroups.map(([kind, label]) => {
        const group = related.filter(period => period.kind === kind);
        if (!group.length) return null;
        return (
          <section className="scene-period-group" key={kind}>
            <h2>{label}</h2>
            <ul>
              {group.map(period => (
                <li key={period.id} style={{ '--period-depth': Math.min(period.depth, 3) }}>
                  <Link to={pathFor(period)}>{period.name}</Link>
                  <small>{galleries[period.id]?.length ? countLabel(galleries[period.id].length) : period.speculative ? 'Speculative' : 'No scenes yet'}</small>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function SceneGallery({period, sceneId}) {
  const navigate = useNavigate();
  const scenes = galleries[period.id] || [];
  const active = sceneId == null ? 0 : scenes.findIndex(scene => scene.id === sceneId);
  const scene = scenes[active];
  const location = geography.locations[scene?.id];
  const map = geography.maps[location?.map];
  const step = direction => {
    const next = scenes[active + direction];
    if (next) navigate(pathFor(period, next), { replace: true });
  };
  function stepWithKeys(event) {
    const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (direction && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      step(direction);
    }
  }

  return (
    <>
      <Link className="scene-back" to="/scenes">← Browse periods</Link>
      <div className="scene-heading scene-period-heading">
        <h1>{period.name}</h1>
        <p>{periodRange(period)}{map && <> <a className="scene-map-link" href="#scene-location">View on map ↓</a></>}</p>
      </div>
      {!scene ? <p role="status" className="scene-empty">
        {sceneId ? 'This scene could not be found.' : period.speculative ? 'This period refers to a speculative future.' : 'No scenes for this period yet.'}
        {sceneId && scenes.length > 0 && <> <Link to={pathFor(period)}>Open the gallery</Link></>}
      </p> : (
        <div className="scene-viewer">
          <section className="scene-picker" aria-label="Choose a scene" onKeyDown={stepWithKeys}>
            <div className="scene-picker-controls">
              <span aria-live="polite">{active + 1} / {scenes.length}</span>
              <div>
                <button type="button" aria-label="Previous scene" onClick={() => step(-1)} disabled={active === 0}>←</button>
                <button type="button" aria-label="Next scene" onClick={() => step(1)} disabled={active === scenes.length - 1}>→</button>
              </div>
            </div>
            <ol>
              {scenes.map((option, index) => (
                <li key={option.id}>
                  <Link to={pathFor(period, option)} replace aria-current={index === active ? 'true' : undefined} aria-label={option.title}>
                    <img src={sceneImageUrl(option, 240)} alt="" width="240" height="160" loading="lazy" />
                    <span>{option.title}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
          <figure className="scene-photo">
            <img
              key={scene.id}
              src={sceneImageUrl(scene, 640)}
              srcSet={`${sceneImageUrl(scene, 640)} 640w, ${sceneImageUrl(scene, 1440)} 1440w`}
              sizes="(max-width: 760px) calc(100vw - 36px), (max-width: 1200px) calc(100vw - 306px), 894px"
              width="1440" height="960" alt={scene.alt} fetchPriority="high"
            />
            <figcaption>
              <h2 aria-live="polite">{scene.title}</h2>
              <p className="scene-place">{scene.place} <span aria-hidden="true">·</span> {scene.date}</p>
              <p>{scene.caption}</p>
              <details key={scene.id}>
                <summary>Reconstruction and source</summary>
                <p>AI-generated reconstruction. Details such as the exact view, light, and arrangement are interpreted.</p>
                <a href={scene.source.url} target="_blank" rel="noreferrer">{scene.source.title} ↗</a>
              </details>
            </figcaption>
            {map && <PeriodSceneMap
              key={period.id}
              mapId={location.map}
              map={map}
              location={location}
              place={scene.place}
              climate={geography.climates?.[period.id]}
              overview={geography.overviews?.[period.id]}
            />}
          </figure>
        </div>
      )}
    </>
  );
}

export default function PeriodScenes() {
  const { periodId, sceneId } = useParams();
  const period = periods.find(item => item.id === periodId);
  useEffect(() => {
    document.title = `${period?.name || 'Scenes through time'} | Chronica Omnium`;
    const map = window.location.hash === '#scene-location' && document.getElementById('scene-location');
    if (map) map.scrollIntoView();
    else window.scrollTo(0, 0);
    return () => { document.title = 'Chronica Omnium'; };
  }, [period]);

  return (
    <>
      <SiteHeader />
      <main className="scene-page">
        {period ? <SceneGallery period={period} sceneId={sceneId} /> :
          periodId ? <><h1>Period not found</h1><Link className="scene-back" to="/scenes">← Browse periods</Link></> :
          <SceneIndex />}
      </main>
    </>
  );
}
