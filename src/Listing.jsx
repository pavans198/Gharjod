import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { API_URL } from './api.js';
import './listing.css';

const AMENITIES = ['Parking', 'Lift', 'Security', 'Power backup', 'Water supply', 'Gym', 'Swimming pool', 'Garden', 'Play area', 'CCTV'];
const headers = type => ({ 'Content-Type': type, Authorization: 'Bearer ' + localStorage.getItem('gharjod_token') });
const request = async (path, options) => {
  const res = await fetch(API_URL + path, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Something went wrong');
  return data;
};

export function PropertyMore({ property }) {
  const [info, setInfo] = useState(null);
  const [big, setBig] = useState('');
  useEffect(() => {
    setInfo(null); setBig('');
    request('/details/' + property.id).then(setInfo).catch(() => {});
    request('/details/' + property.id + '/view', { method: 'POST' }).catch(() => {});
  }, [property.id]);
  if (!info) return null;
  return (
    <div className="more">
      {info.photos.length > 0 && (
        <div className="thumbs">
          {info.photos.map((p, i) => <button type="button" key={p} onClick={() => setBig(p)}><img src={p} alt={'Photo ' + (i + 1)} /></button>)}
        </div>
      )}
      {big && createPortal(<div className="lightbox" onClick={() => setBig('')}><img src={big} alt="" /></div>, document.body)}
      {info.furnishing && <p><b>Furnishing:</b> {info.furnishing}</p>}
      {info.amenities.length > 0 && <div className="chips">{info.amenities.map(a => <span key={a}>{a}</span>)}</div>}
    </div>
  );
}

export function ListingDetails({ id, title }) {
  const [form, setForm] = useState(null);
  const [status, setStatus] = useState('');
  const open = async () => {
    setStatus('');
    try { setForm(await request('/details/' + id, { headers: headers('application/json') })); }
    catch (e) { window.alert(e.message); }
  };
  const upload = async e => {
    const files = [...e.target.files].slice(0, 6 - form.photos.length);
    e.target.value = '';
    for (const file of files) {
      setStatus('Uploading...');
      try {
        const { url } = await request('/upload', { method: 'POST', headers: headers(file.type), body: file });
        setForm(f => ({ ...f, photos: [...f.photos, url] }));
        setStatus('Photo added. Press Save.');
      } catch (error) { setStatus(error.message); }
    }
  };
  const save = async () => {
    setStatus('Saving...');
    try {
      const { photos, amenities, furnishing } = form;
      setStatus((await request('/details/' + id, { method: 'PUT', headers: headers('application/json'), body: JSON.stringify({ photos, amenities, furnishing }) })).message);
    } catch (error) { setStatus(error.message); }
  };
  const toggle = a => setForm(f => ({ ...f, amenities: f.amenities.includes(a) ? f.amenities.filter(x => x !== a) : [...f.amenities, a] }));
  return (
    <>
      <button type="button" className="savedBtn" onClick={open}>Photos and amenities</button>
      {form && createPortal(
        <div className="overlay" onClick={() => setForm(null)}>
          <div className="formModal more" onClick={e => e.stopPropagation()}>
            <button type="button" className="close" onClick={() => setForm(null)}>X</button>
            <h2>{title}</h2>
            <p>Views: <b>{form.views}</b></p>
            <label>Photos (up to 6)<input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={form.photos.length >= 6} onChange={upload} /></label>
            <div className="thumbs">
              {form.photos.map(p => (
                <button type="button" key={p} title="Remove photo" onClick={() => setForm(f => ({ ...f, photos: f.photos.filter(x => x !== p) }))}><img src={p} alt="" /><i>X</i></button>
              ))}
            </div>
            <label>Furnishing
              <select value={form.furnishing} onChange={e => setForm({ ...form, furnishing: e.target.value })}>
                <option value="">Not given</option>
                <option>Unfurnished</option><option>Semi-furnished</option><option>Fully furnished</option>
              </select>
            </label>
            <div className="checks">
              {AMENITIES.map(a => <label key={a}><input type="checkbox" checked={form.amenities.includes(a)} onChange={() => toggle(a)} />{a}</label>)}
            </div>
            {status && <p role="status">{status}</p>}
            <button type="button" className="sellBtn submitBtn" onClick={save}>Save</button>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
