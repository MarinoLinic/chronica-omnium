import { useEffect, useState } from 'react';

const longitudeLines = [-120, -60, 0, 60, 120];
const latitudeLines = [-60, -30, 0, 30, 60];

export default function PeriodSceneMap({mapId, map, location, place, climate, overview}) {
  const [result, setResult] = useState(null);
  const [view, setView] = useState(overview ? 'overview' : 'location');
  const showClimate = view === 'climate' && climate;
  const showOverview = view === 'overview' && overview;
  const context = showClimate || showOverview;
  const assetId = showOverview ? null : showClimate ? climate.assetId : mapId;
  useEffect(() => {
    if (!assetId) return;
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
  }, [assetId]);
  const active = result?.assetId === assetId ? result : null;
  const geometry = active?.geometry;
  const [longitude, latitude] = location.coordinates;
  const mapLabel = showOverview ? `Overview · ${overview.ageMa} million years ago` :
    showClimate ? `Climate model · ${climate.ageMa} million years ago` :
    map.ageMa != null ? `Reconstruction · ${map.ageMa} million years ago` :
    map.ageKa != null ? `Reconstruction · about ${(map.ageKa * 1000).toLocaleString('en-US')} years ago` :
    'Present-day coastline';
  const markLabel = location.coordinateKind === 'evidence' ?
    (location.precision === 'site' ? 'Evidence locality today' : 'Evidence region today') :
    (location.precision === 'site' ? 'Approximate site' : 'Approximate area');
  const source = (context || map).source;
  const title = showOverview ? 'Ancient Earth' : showClimate ? 'Regional climate' : 'Scene location';

  return (
    <section className="scene-map" id="scene-location" aria-labelledby="scene-map-title">
      <div className="scene-map-heading">
        <h2 id="scene-map-title">{title}</h2>
        <span>{mapLabel}</span>
      </div>
      {(climate || overview) && <div className="scene-map-modes" role="group" aria-label="Map view">
        {overview && <button type="button" aria-pressed={Boolean(showOverview)} onClick={() => setView('overview')}>Ancient Earth</button>}
        <button type="button" aria-pressed={!context} onClick={() => setView('location')}>{overview ? 'Evidence site today' : 'Location'}</button>
        {climate && <button type="button" aria-pressed={Boolean(showClimate)} onClick={() => setView('climate')}>Climate</button>}
      </div>}
      <div className="scene-map-frame" style={showClimate ? {background: climate.legend[0].color} : undefined}>
        {showOverview ? (
          <img src={`/media/period-maps/${overview.assetId}.webp`} width={overview.width} height={overview.height}
            alt={`${overview.title}, ${overview.ageMa} million years ago.`} loading="lazy" />
        ) : geometry ? (
          <svg viewBox="0 0 360 180" role="img" aria-label={showClimate ? mapLabel : `${mapLabel}. ${markLabel} of ${place}.`}>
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
            {!showClimate && <g transform={`translate(${longitude + 180} ${90 - latitude})`} className="scene-map-marker">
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
            <p><span className="scene-map-key-marker" aria-hidden="true"></span> {markLabel} · {location.coordinateKind === 'evidence' ? location.anchor : place}</p>
            {geometry?.continentalMargins && <p><span className="scene-map-key-margin" aria-hidden="true"></span> Continental margin</p>}
            {geometry?.icePath && <p><span className="scene-map-key-ice" aria-hidden="true"></span> {map.iceScope || 'Grounded ice'}</p>}
          </>}
        </div>
        <details key={view}>
          <summary>{showOverview ? 'Overview model and source' : showClimate ? 'Climate model and source' : 'Map and location sources'}</summary>
          {!context && location.note && <p>{location.note}</p>}
          {!context && <p><a href={location.source.url} target="_blank" rel="noreferrer">{location.source.title} ↗</a></p>}
          <p><a href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a>
            {source.licenseUrl && <> · <a href={source.licenseUrl} target="_blank" rel="noreferrer">{source.license}</a></>}
          </p>
          {!context && map.iceSource && <p>
            <a href={map.iceSource.url} target="_blank" rel="noreferrer">{map.iceSource.title} ↗</a>
            {' · '}<a href={map.iceSource.licenseUrl} target="_blank" rel="noreferrer">{map.iceSource.license}</a>
          </p>}
          {(context || map).note && <p>{(context || map).note}</p>}
        </details>
      </div>
    </section>
  );
}
