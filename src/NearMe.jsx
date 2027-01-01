import React, { useState } from 'react';

// rough centre of each area: [name, latitude, longitude, other spelling]
const AREAS = [
  ['Alandi', 18.677, 73.897], ['Aundh', 18.558, 73.808], ['Baner', 18.559, 73.787], ['Bavdhan', 18.513, 73.778],
  ['Bhosari', 18.621, 73.850], ['Chinchwad', 18.646, 73.782], ['Hadapsar', 18.508, 73.926], ['Hinjewadi', 18.591, 73.739, 'hinjawadi'],
  ['Katraj', 18.448, 73.858], ['Kharadi', 18.551, 73.940], ['Kondhwa', 18.477, 73.891], ['Koregaon Park', 18.536, 73.894],
  ['Kothrud', 18.507, 73.808], ['Moshi', 18.671, 73.849], ['Nigdi', 18.652, 73.770], ['Pimple Saudagar', 18.598, 73.801],
  ['Pimpri', 18.628, 73.801], ['Shivajinagar', 18.531, 73.845], ['Viman Nagar', 18.568, 73.914], ['Wagholi', 18.581, 73.983],
  ['Wakad', 18.598, 73.764], ['Warje', 18.485, 73.801]
];
const km = (a, b, c, d) => Math.hypot((a - c) * 111, (b - d) * 105);

export default function NearMe({ query, near, onArea, onNear }) {
  const [status, setStatus] = useState('');
  const show = () => document.getElementById('listings')?.scrollIntoView({ behavior: 'smooth' });
  const locate = () => {
    if (!navigator.geolocation) return setStatus('This browser cannot share location. Choose an area.');
    setStatus('Finding your location...');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const list = AREAS.map(a => ({ a, far: km(coords.latitude, coords.longitude, a[1], a[2]) })).sort((x, y) => x.far - y.far);
      if (list[0].far > 15) return setStatus('You seem to be outside Pune. Choose an area.');
      const close = list.filter((x, i) => i === 0 || x.far <= 5);
      onArea('');
      onNear(close.flatMap(x => [x.a[0].toLowerCase(), ...x.a.slice(3)]));
      setStatus('Near you: ' + close.map(x => x.a[0]).join(', '));
      show();
    }, () => setStatus('Location is blocked or not available. Choose an area.'), { timeout: 10000 });
  };
  const pick = e => { onNear(null); setStatus(''); onArea(e.target.value); if (e.target.value) show(); };
  return (
    <div className="localities">
      <select aria-label="Area" value={AREAS.some(a => a[0] === query) ? query : ''} onChange={pick}>
        <option value="">All areas</option>
        {AREAS.map(a => <option key={a[0]} value={a[0]}>{a[0]}</option>)}
      </select>
      <button type="button" className={near ? 'on' : ''} onClick={locate}>Use my location</button>
      {near && <button type="button" onClick={() => { onNear(null); setStatus(''); }}>Clear location</button>}
      {status && (near || !status.startsWith('Near you')) && <span role="status">{status}</span>}
    </div>
  );
}
