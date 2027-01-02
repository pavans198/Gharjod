import React, { useEffect, useRef, useState } from 'react';

export const PLACES = {
  'Pimpri-Chinchwad': ['Akurdi', 'Bhosari', 'Charholi', 'Chikhali', 'Chinchwad', 'Dapodi', 'Dighi', 'Kalewadi', 'Kiwale', 'Moshi', 'Nigdi',
    'Pimple Gurav', 'Pimple Nilakh', 'Pimple Saudagar', 'Pimpri', 'Punawale', 'Rahatani', 'Ravet', 'Sangvi', 'Talawade', 'Tathawade', 'Thergaon', 'Wakad'],
  'Pune': ['Aundh', 'Balewadi', 'Baner', 'Bavdhan', 'Bibwewadi', 'Deccan', 'Dhanori', 'Dhayari', 'Hadapsar', 'Kalyani Nagar', 'Karve Nagar',
    'Katraj', 'Kharadi', 'Kondhwa', 'Koregaon Park', 'Kothrud', 'Lohegaon', 'Magarpatta', 'NIBM', 'Pashan', 'Shivajinagar', 'Sinhagad Road',
    'Swargate', 'Undri', 'Viman Nagar', 'Vishrantwadi', 'Wagholi', 'Warje', 'Yerawada'],
  'Around Pune': ['Alandi', 'Chakan', 'Hinjewadi', 'Lonavala', 'Marunji', 'Mulshi', 'Talegaon']
};
const ALL = Object.values(PLACES).flat();
const ALIAS = { hinjewadi: 'hinjawadi' };

const has = (text, area) => [area.toLowerCase(), ALIAS[area.toLowerCase()]].filter(Boolean)
  .some(name => new RegExp('\\b' + name + '\\b').test(text));

export const isPlace = value => value === 'Pune' || value === 'Pimpri-Chinchwad' || ALL.includes(value);

export function matchPlace(location, place) {
  let text = String(location || '').toLowerCase();
  const wanted = place.toLowerCase();
  if (wanted === 'pimpri-chinchwad') return /pimpri[- ]chinchwad|pcmc/.test(text) || PLACES['Pimpri-Chinchwad'].some(a => has(text, a));
  // "Wakad, Pimpri-Chinchwad" must not count as the area Pimpri or Chinchwad
  text = text.replace(/pimpri[- ]chinchwad/g, '');
  if (wanted === 'pune') return has(text, 'Pune') || PLACES.Pune.some(a => has(text, a));
  return has(text, place);
}

export function PlaceOptions() {
  return Object.entries(PLACES).map(([city, list]) => (
    <optgroup key={city} label={city}>
      {city !== 'Around Pune' && <option value={city}>All {city}</option>}
      {list.map(a => <option key={a} value={a}>{a}</option>)}
    </optgroup>
  ));
}

const split = value => {
  const parts = String(value || '').split(',').map(x => x.trim()).filter(Boolean);
  const area = ALL.find(a => parts.some(p => p.toLowerCase() === a.toLowerCase()));
  if (!area) return { area: parts.length ? 'Other' : '', detail: parts.join(', ') };
  const skip = [area.toLowerCase(), 'pune', 'pimpri-chinchwad'];
  return { area, detail: parts.filter(p => !skip.includes(p.toLowerCase())).join(', ') };
};

const join = (area, detail) => {
  if (area === 'Other') return detail.trim();
  if (!area) return '';
  const city = PLACES['Pimpri-Chinchwad'].includes(area) ? 'Pimpri-Chinchwad' : 'Pune';
  return [detail.trim(), area, city].filter(Boolean).join(', ');
};

export function LocationField({ value = '' }) {
  const [form, setForm] = useState(() => split(value));
  const ref = useRef(null);
  useEffect(() => {
    const owner = ref.current?.form;
    const reset = () => setForm(split(value));
    owner?.addEventListener('reset', reset);
    return () => owner?.removeEventListener('reset', reset);
  }, [value]);
  const other = form.area === 'Other';
  return (
    <>
      <label>
        Location area
        <select required value={form.area} onChange={e => setForm({ ...form, area: e.target.value })}>
          <option value="">Choose area</option>
          {Object.entries(PLACES).map(([city, list]) => (
            <optgroup key={city} label={city}>{list.map(a => <option key={a} value={a}>{a}</option>)}</optgroup>
          ))}
          <option value="Other">Other area</option>
        </select>
      </label>
      <label>
        {other ? 'Area name' : 'Society / landmark (optional)'}
        <input value={form.detail} required={other} maxLength={120} placeholder={other ? 'Type the area' : 'e.g. near Datta Mandir'}
          onChange={e => setForm({ ...form, detail: e.target.value })} />
      </label>
      <input ref={ref} type="hidden" name="location" value={join(form.area, form.detail)} readOnly />
    </>
  );
}
