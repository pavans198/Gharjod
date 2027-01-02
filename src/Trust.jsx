import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { API_URL } from './api.js';
import { areaText, isLand } from './land.jsx';
import './trust.css';

const call = async (path, method = 'GET', body) => {
  const res = await fetch(API_URL + '/trust' + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('gharjod_token') },
    body: body && JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Something went wrong');
  return data;
};

// shared list of up to 3 property ids being compared
let picked = [];
const listeners = new Set();
const setPicked = next => { picked = next; listeners.forEach(f => f(next)); };
function usePicked() {
  const [list, setList] = useState(picked);
  useEffect(() => { listeners.add(setList); setList(picked); return () => listeners.delete(setList); }, []);
  return list;
}

export function TrustRow({ property }) {
  const [badge, setBadge] = useState(null);
  const list = usePicked();
  const added = list.includes(property.id);
  useEffect(() => {
    setBadge(null);
    call('/badge/' + property.id).then(setBadge).catch(() => {});
  }, [property.id]);
  return (
    <div className="trustRow">
      {badge?.verified && <span className="verified">&#10003; Verified agent{badge.rera ? ' | RERA ' + badge.rera : ''}</span>}
      <a target="_blank" rel="noopener noreferrer" href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(property.location + ', Pune')}>View area on map</a>
      <button type="button" disabled={!added && list.length >= 3}
        onClick={() => setPicked(added ? list.filter(i => i !== property.id) : [...list, property.id])}>
        {added ? 'Remove from compare' : list.length >= 3 ? 'Compare list is full' : 'Add to compare'}
      </button>
    </div>
  );
}

export function CompareBar({ properties }) {
  const list = usePicked();
  const [open, setOpen] = useState(false);
  const items = list.map(id => properties.find(p => p.id === id)).filter(Boolean);
  if (!items.length) return null;
  const rows = [['Price', p => p.priceLabel], ['For', p => p.purpose], ['Type', p => p.type], ['Location', p => p.location],
    ['Bedrooms', p => p.beds || '-'], ['Bathrooms', p => p.baths || '-'], ['Area', p => p.area ? areaText(p.type, p.area) : '-'],
    ['Price per sqft / acre', p => p.area ? '\u20B9' + Math.round(p.price / p.area * (isLand(p.type) ? 43560 : 1)).toLocaleString('en-IN') + (isLand(p.type) ? ' / acre' : ' / sqft') : '-']];
  return createPortal(
    <>
      <button type="button" className="compareFab" onClick={() => setOpen(true)}>Compare ({items.length})</button>
      {open && (
        <div className="overlay compareOverlay" onClick={() => setOpen(false)}>
          <div className="formModal compareBox" onClick={e => e.stopPropagation()}>
            <button type="button" className="close" onClick={() => setOpen(false)}>X</button>
            <h2>Compare properties</h2>
            <table>
              <thead><tr><th></th>{items.map(p => <th key={p.id}>{p.title}</th>)}</tr></thead>
              <tbody>{rows.map(([label, get]) => <tr key={label}><th>{label}</th>{items.map(p => <td key={p.id}>{get(p)}</td>)}</tr>)}</tbody>
            </table>
            <button type="button" className="savedBtn" onClick={() => { setPicked([]); setOpen(false); }}>Clear list</button>
          </div>
        </div>
      )}
    </>,
    document.body
  );
}

let leads;
export function LeadStatus({ id }) {
  const [status, setStatus] = useState('New');
  useEffect(() => {
    leads ||= call('/leads').finally(() => { leads = null; });
    const request = leads;
    request.then(rows => setStatus(rows.find(r => r.enquiry_id === id)?.status || 'New')).catch(() => {});
  }, [id]);
  const save = async e => {
    const next = e.target.value;
    try { await call('/leads/' + id, 'PUT', { status: next }); setStatus(next); }
    catch (error) { window.alert(error.message); }
  };
  return (
    <label className="leadStatus">Lead status
      <select value={status} onChange={save}>{['New', 'Called', 'Visit fixed', 'Closed'].map(s => <option key={s}>{s}</option>)}</select>
    </label>
  );
}

export function AgentsButton() {
  const [rows, setRows] = useState(null);
  const load = () => call('/agents').then(setRows).catch(e => window.alert(e.message));
  const change = async (agent, verified) => {
    let rera = '';
    if (verified) {
      rera = window.prompt('MahaRERA agent number (check it on the MahaRERA website first)', agent.rera || '');
      if (rera === null) return;
    }
    try { await call('/agents/' + agent.id, 'PUT', { verified, rera }); load(); }
    catch (e) { window.alert(e.message); }
  };
  return (
    <>
      <button type="button" className="savedBtn" onClick={load}>Agents</button>
      {rows && createPortal(
        <div className="overlay" onClick={() => setRows(null)}>
          <div className="formModal compareBox" onClick={e => e.stopPropagation()}>
            <button type="button" className="close" onClick={() => setRows(null)}>X</button>
            <h2>Agents</h2>
            {rows.length === 0 && <p>No agents yet.</p>}
            {rows.map(a => (
              <div className="agentItem" key={a.id}>
                <div><b>{a.name}</b><small>{a.email} | {a.phone || 'no phone'}{a.verified ? ' | Verified ' + (a.rera || '') : ''}</small></div>
                <button type="button" className="savedBtn" onClick={() => change(a, !a.verified)}>{a.verified ? 'Remove badge' : 'Verify'}</button>
              </div>
            ))}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
