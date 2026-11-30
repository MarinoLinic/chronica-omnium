import { useEffect, useState } from 'react';
import { useNearViewport } from '../utils/near-viewport.js';

const longitudeLines = [-120, -60, 0, 60, 120];
const latitudeLines = [-60, -30, 0, 30, 60];

export default function PeriodSceneMap({mapId, map, present, location, place, climate, overview}) {
  const [section, nearby] = useNearViewport('0px');
  const [result, setResult] = useState(null);
  const [view, setView] = useState(overview ? 'overview' : 'location');
  const hasReconstruction = Boolean(mapId && mapId !== 'present-day');
  const showClimate = view === 'climate' && climate;
  const showOverview = view === 'overview' && overview;
  const context = showClimate || showOverview;
  const showReconstruction = !context && view === 'location' && hasReconstruction;
  const showPresent = !context && !showReconstruction;
  const activeMap = showReconstruction ? map : present;
  const assetId = showOverview ? null : showClimate ? climate.assetId : showReconstruction ? mapId : 'present-day';
  useEffect(() => {
    if (!nearby || !assetId) return;
    const controller = new AbortController();
    fetch(`/media/period-maps/${assetId}.json`, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('Map unavailable');
        return response.json();
      })
      .then(value => setResult({ assetId, geometry: value }))
      .catch(error => {
        if (error.name !== 'AbortError') setResult({ assetId, geometry: null });
      });
    return () => controller.abort();
  }, [assetId, nearby]);
  const active = result?.assetId === assetId ? result : null;
  const geometry = active?.geometry;
  const coordinates = showReconstruction ? location.coordinates : showPresent ?
    (location?.modernCoordinates || (map?.ageMa == null ? location?.coordinates : null)) : null;
  const [longitude, latitude] = coordinates || [];
  const mapLabel = showOverview ? `Overview · ${overview.ageMa} million years ago` :
    showClimate ? `Climate model · ${climate.ageMa} million years ago` :
    activeMap.ageMa != null ? `Reconstruction · ${activeMap.ageMa} million years ago` :
    activeMap.ageKa != null ? `Reconstruction · about ${(activeMap.ageKa * 1000).toLocaleString('en-US')} years ago` :
    'Present-day coastline';
  const isEvidence = showPresent && (location?.coordinateKind === 'evidence' || map?.ageMa != null);
  const markLabel = isEvidence ?
    (location.precision === 'site' ? 'Evidence locality today' : 'Evidence region today') :
    (location?.precision === 'site' ? 'Approximate site' : 'Approximate area');
  const source = (context || activeMap).source;
  const title = showOverview ? 'Ancient Earth' : showClimate ? 'Regional climate' : showPresent ? 'Location today' : 'Ancient location';

  return (
    <section ref={section} className="scene-map" id="scene-location" aria-labelledby="scene-map-title">
      <div className="scene-map-heading">
        <h2 id="scene-map-title">{title}</h2>
        <span>{mapLabel}</span>
      </div>
      {(overview || hasReconstruction || climate) && <div className="scene-map-modes" role="group" aria-label="Map view">
        {overview && <button type="button" aria-pressed={Boolean(showOverview)} onClick={() => setView('overview')}>Ancient Earth</button>}
        {hasReconstruction && <button type="button" aria-pressed={showReconstruction} onClick={() => setView('location')}>Ancient location</button>}
        <button type="button" aria-pressed={showPresent} onClick={() => setView('present')}>Present-day map</button>
        {climate && <button type="button" aria-pressed={Boolean(showClimate)} onClick={() => setView('climate')}>Climate</button>}
      </div>}
      <div className="scene-map-frame" style={showClimate ? {background: climate.legend[0].color} : undefined}>
        {!nearby ? null : showOverview ? (
          <img src={`/media/period-maps/${overview.assetId}.webp`} width={overview.width} height={overview.height}
            alt={`${overview.title}, ${overview.ageMa} million years ago.`} loading="lazy" />
        ) : geometry ? (
          <svg viewBox="0 0 360 180" role="img" aria-label={coordinates ? `${mapLabel}. ${markLabel} of ${isEvidence ? location.anchor : place}.` : mapLabel}>
            <g transform={geometry.land ? 'scale(0.375)' : undefined}>
              {geometry.continentalMargins && <path d={geometry.continentalMargins} className="scene-map-margins" fillRule="evenodd" />}
              <path d={geometry.land || geometry.path} className="scene-map-land" fillRule="evenodd" />
              {geometry.icePath && <path d={geometry.icePath} className="scene-map-ice" fillRule="evenodd" />}
              {showClimate && climate.legend.slice(1).map(item => (
                <path key={item.id} d={geometry.layers?.[item.id]} fill={item.color} fillRule="evenodd" />
              ))}
            </g>
            <g className="scene-map-grid">
              {longitudeLines.map(value => <line key={value} x1={value + 180} x2={value + 180} y1="0" y2="180" />)}
              {latitudeLines.map(value => <line key={value} x1="0" x2="360" y1={90 - value} y2={90 - value} />)}
            </g>
            {coordinates && <g transform={`translate(${longitude + 180} ${90 - latitude})`} className="scene-map-marker">
              <circle r="5.5" />
              <circle r="2.4" />
            </g>}
          </svg>
        ) : <p role="status">{active ? 'The map could not be loaded.' : 'Loading map…'}</p>}
      </div>
      <div className="scene-map-caption">
        <div className="scene-map-key">
          {context ? context.legend.map(item => <p key={item.label}>
            <span style={{background: item.color}} aria-hidden="true"></span> {item.label}
          </p>) : <>
            {coordinates ? <p><span className="scene-map-key-marker" aria-hidden="true"></span> {markLabel} · {isEvidence ? location.anchor : place}</p>
              : <p>The scene’s present-day location is unknown.</p>}
            {geometry?.continentalMargins && <p><span className="scene-map-key-margin" aria-hidden="true"></span> Continental margin</p>}
            {geometry?.icePath && <p><span className="scene-map-key-ice" aria-hidden="true"></span> {activeMap.iceScope || 'Grounded ice'}</p>}
          </>}
        </div>
        <details key={view}>
          <summary>{showOverview ? 'Overview model and source' : showClimate ? 'Climate model and source' : 'Map and location sources'}</summary>
          {!context && location?.note && <p>{location.note}</p>}
          {!context && location?.source && <p><a href={location.source.url} target="_blank" rel="noreferrer">{location.source.title} ↗</a></p>}
          <p><a href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a>
            {source.licenseUrl && <> · <a href={source.licenseUrl} target="_blank" rel="noreferrer">{source.license}</a></>}
          </p>
          {!context && activeMap.iceSource && <p>
            <a href={activeMap.iceSource.url} target="_blank" rel="noreferrer">{activeMap.iceSource.title} ↗</a>
            {' · '}<a href={activeMap.iceSource.licenseUrl} target="_blank" rel="noreferrer">{activeMap.iceSource.license}</a>
          </p>}
          {(context || activeMap).note && <p>{(context || activeMap).note}</p>}
        </details>
      </div>
    </section>
  );
}
