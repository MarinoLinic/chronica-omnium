import { useEffect, useLayoutEffect, useRef } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import timeScales from '../generated/time-scales.json';
import manifest from '../generated/period-scenes.json';
import geography from '../../data/reference/period-scene-locations.json';
import { formatYear } from '../utils/dates.js';
import { focusedScenePeriods, sceneCollections, sceneImageSet, sceneImageUrl, scenePeriodGroups, scenePeriods } from '../utils/period-scenes.js';
import { useNearViewport } from '../utils/near-viewport.js';
import { resumeReaderUrl, useReaderPosition } from '../utils/reader-position.js';
import SiteHeader from './SiteHeader.jsx';
import PeriodSceneMap from './PeriodSceneMap.jsx';
import '../styles/period-scenes.css';

const periods = scenePeriods(timeScales);
const periodsById = new Map(periods.map(period => [period.id, period]));
const galleries = sceneCollections(manifest);
const groupName = Object.fromEntries(scenePeriodGroups);
const chronological = (a, b) => a.start - b.start || a.end - b.end || a.name.localeCompare(b.name);
const browsablePeriods = periods.filter(period => galleries[period.id]?.own.length).sort(chronological);
const pathFor = (period, scene) => `/scenes/${period.id}${scene ? `/${scene.id}` : ''}`;
const countLabel = count => `${count} ${count === 1 ? 'scene' : 'scenes'}`;
const iceAgeOrder = new Map([
  ['climatic-last-glacial-maximum', 0],
  ['archeological-upper-paleolithic', 1],
  ['geologic-pleistocene', 2],
  ['climatic-last-glacial-period', 3],
]);

function SceneCover({ scene }) {
  const [ref, nearby] = useNearViewport('180px');
  return (
    <span ref={ref} className="scene-card-cover">
      {nearby && <img
        src={sceneImageUrl(scene, 640)}
        srcSet={sceneImageSet(scene, [240, 640])}
        sizes="(max-width: 760px) calc(50vw - 24px), (max-width: 1200px) calc(50vw - 46px), 554px"
        width="640" height="427" alt=""
      />}
    </span>
  );
}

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
  const { search } = useLocation();
  useReaderPosition('/scenes', search);
  const indexState = { indexUrl: '/scenes' + search };
  const query = params.get('q') || '';
  const showAll = params.get('view') === 'all';
  const year = Number(params.get('year'));
  const hasYear = Number.isSafeInteger(year) && year !== 0;
  const filter = query.trim().toLocaleLowerCase();
  const candidates = periods.filter(period =>
    (!hasYear || (year >= period.start && year <= period.end)) &&
    (showAll || galleries[period.id]) &&
    [period.name, period.alt_name, groupName[period.kind], iceAgeOrder.has(period.id) ? 'Ice Age' : null]
      .some(text => text?.toLocaleLowerCase().includes(filter))
  );
  if (filter === 'ice age') candidates.sort((a, b) =>
    (iceAgeOrder.get(a.id) ?? iceAgeOrder.size) - (iceAgeOrder.get(b.id) ?? iceAgeOrder.size)
  );
  const matching = hasYear && !showAll && !filter ? focusedScenePeriods(candidates, year) : candidates;
  const cards = showAll ? [] : matching.filter(period => galleries[period.id]?.own.length);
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
        <input type="search" aria-label="Find a period" placeholder="Find a period…" value={query} onChange={event => setParam('q', event.target.value)} />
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
            const { own } = galleries[period.id];
            return (
              <li key={period.id}>
                <Link className="scene-card" to={pathFor(period)} state={indexState}>
                  <SceneCover scene={own[0]} />
                  <span className="scene-card-label">
                    <strong>{period.name}</strong>
                    <small>{countLabel(own.length)}</small>
                    <span className="scene-card-range">{periodRange(period)}</span>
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
                  <Link to={pathFor(period)} state={indexState}>
                    <strong>{period.name}</strong>
                    <small>{periodRange(period)}</small>
                  </Link>
                  <small>{galleries[period.id]?.own.length ? countLabel(galleries[period.id].own.length) :
                    galleries[period.id]?.related.length ? 'Related scenes' : 'No scenes yet'}</small>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function RelatedScenes({ scenes, state, expanded }) {
  if (!scenes.length) return null;
  return (
    <details className="scene-crosslinks" open={expanded} key={expanded}>
      <summary>Related scenes in other periods</summary>
      <ul>
        {scenes.map(scene => {
          const parent = periodsById.get(scene.primaryPeriod);
          return <li key={scene.id}><Link to={pathFor(parent, scene)} state={state}>{scene.title}</Link>
            <small>{parent.name}</small></li>;
        })}
      </ul>
    </details>
  );
}

function SceneGallery({period, sceneId}) {
  const navigate = useNavigate();
  const { state, hash } = useLocation();
  const thumbnails = useRef(null);
  const { own: scenes = [], related = [] } = galleries[period.id] || {};
  const active = sceneId == null ? 0 : scenes.findIndex(scene => scene.id === sceneId);
  const scene = scenes[active];
  const location = geography.locations[scene?.id];
  const map = geography.maps[location?.map];
  const options = scenes.length ? browsablePeriods : [...browsablePeriods, period].sort(chronological);
  const periodIndex = options.indexOf(period);
  const previous = options[periodIndex - 1];
  const next = options[periodIndex + 1];
  useLayoutEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: 'instant' });
    // Switching photos or selecting a map preserves the gallery position.
  }, [period.id]);
  useLayoutEffect(() => {
    const list = thumbnails.current;
    if (!list || list.scrollWidth <= list.clientWidth) return;
    const selected = list.children[active];
    if (!selected) return;
    const frame = list.getBoundingClientRect();
    const item = selected.getBoundingClientRect();
    if (item.left < frame.left) list.scrollLeft += item.left - frame.left;
    else if (item.right > frame.right) list.scrollLeft += item.right - frame.right;
  }, [period.id, active]);
  const step = direction => {
    const next = scenes[active + direction];
    if (next) navigate(pathFor(period, next) + hash, { replace: true, state });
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
      <Link className="scene-back" to={state?.indexUrl || resumeReaderUrl('/scenes')}>← All scenes</Link>
      <div className="scene-heading scene-period-heading">
        <h1>{period.name}</h1>
        <p>{periodRange(period)}{scene && <> <a className="scene-map-link" href="#scene-location">View on map ↓</a></>}</p>
      </div>
      <nav className="scene-period-nav" aria-label="Browse scene periods">
        {previous ? <Link to={pathFor(previous)} state={state} aria-label={`Previous period: ${previous.name}`}><span aria-hidden="true">←</span><span>{previous.name}</span></Link> : <span />}
        <select
          aria-label="Choose a period"
          value={period.id}
          onChange={event => navigate(`/scenes/${event.target.value}`, { state })}
        >
          {options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
        </select>
        {next ? <Link to={pathFor(next)} state={state} aria-label={`Next period: ${next.name}`}><span>{next.name}</span><span aria-hidden="true">→</span></Link> : <span />}
      </nav>
      {!scene ? (sceneId || !related.length) && <p role="status" className="scene-empty">
        {sceneId ? 'This scene could not be found.' : period.speculative ? 'This period refers to a speculative future.' : 'No scenes for this period yet.'}
        {sceneId && scenes.length > 0 && <> <Link to={pathFor(period)} state={state}>Open the gallery</Link></>}
      </p> : (
        <div className="scene-viewer">
          {scenes.length > 1 && <section className="scene-picker" aria-label="Choose a scene" onKeyDown={stepWithKeys}>
            <div className="scene-picker-controls">
              <span aria-live="polite">{active + 1} / {scenes.length}</span>
              <div>
                <button type="button" aria-label="Previous scene" onClick={() => step(-1)} disabled={active === 0}>←</button>
                <button type="button" aria-label="Next scene" onClick={() => step(1)} disabled={active === scenes.length - 1}>→</button>
              </div>
            </div>
            <ol ref={thumbnails}>
              {scenes.map((option, index) => (
                <li key={option.id}>
                  <Link to={pathFor(period, option) + hash} state={state} replace aria-current={index === active ? 'true' : undefined} aria-label={option.title}>
                    <img src={sceneImageUrl(option, 120)} srcSet={sceneImageSet(option, [120, 240])}
                      sizes="auto, 76px" alt="" width="120" height="80" loading="lazy" />
                    <span>{option.title}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>}
          <figure className="scene-photo">
            <img
              key={scene.id}
              src={sceneImageUrl(scene, 640)}
              srcSet={sceneImageSet(scene, [640, 960, 1440])}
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
            <RelatedScenes key={period.id} scenes={related} state={state} expanded={false} />
            <PeriodSceneMap
              key={period.id}
              mapId={location?.map}
              map={map}
              present={geography.maps['present-day']}
              location={location}
              place={scene.place}
              climate={geography.climates?.[period.id]}
              overview={geography.overviews?.[period.id]}
            />
          </figure>
        </div>
      )}
      {!scene && <RelatedScenes key={period.id} scenes={related} state={state} expanded />}
    </>
  );
}

export default function PeriodScenes() {
  const { periodId, sceneId } = useParams();
  const { hash, state } = useLocation();
  const period = periodsById.get(periodId);
  useEffect(() => {
    document.title = `${period?.name || 'Scenes through time'} | Chronica Omnium`;
    return () => { document.title = 'Chronica Omnium'; };
  }, [period]);
  const replacement = Object.hasOwn(manifest.replacements, sceneId) ? manifest.replacements[sceneId] : null;
  if (period && (replacement || manifest.galleries[periodId]?.includes(sceneId))) {
    const scene = manifest.scenes[replacement || sceneId];
    if (scene.primaryPeriod !== periodId || replacement) {
      return <Navigate replace state={state} to={`/scenes/${scene.primaryPeriod}/${replacement || sceneId}${hash}`} />;
    }
  }

  return (
    <>
      <SiteHeader />
      <main className="scene-page">
        {period ? <SceneGallery period={period} sceneId={sceneId} /> :
          periodId ? <><h1>Period not found</h1><Link className="scene-back" to={resumeReaderUrl('/scenes')}>← All scenes</Link></> :
          <SceneIndex />}
      </main>
    </>
  );
}
