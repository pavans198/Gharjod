import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { API_URL } from './api.js';
import './extras.css';

const RS = '\u20B9';
const rupees = n => RS + Math.round(n).toLocaleString('en-IN');
const AREAS = ['Wakad', 'Hinjewadi', 'Baner', 'Kharadi', 'Hadapsar', 'Kothrud', 'Wagholi', 'Alandi'];
const REASONS = ['Fake listing', 'Already sold or rented', 'Wrong price or details', 'Wrong phone number', 'Other'];

export function Localities({ value, onPick }) {
  return (
    <div className="localities">
      <span>Popular in Pune:</span>
      {AREAS.map(a => (
        <button type="button" key={a} className={value === a ? 'on' : ''}
          onClick={() => {
            onPick(value === a ? '' : a);
            document.getElementById('listings')?.scrollIntoView({ behavior: 'smooth' });
          }}>{a}</button>
      ))}
    </div>
  );
}

// Opens the listing named in a shared link such as /?property=12
export function DeepLink({ properties, onOpen }) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current || !properties.length) return;
    done.current = true;
    const id = new URLSearchParams(location.search).get('property');
    const found = id && properties.find(p => String(p.id) === id);
    if (found) onOpen(found);
    if (id) history.replaceState(null, '', location.pathname);
  }, [properties]);
  return null;
}

function Emi({ price }) {
  const [down, setDown] = useState(20);
  const [rate, setRate] = useState(8.5);
  const [years, setYears] = useState(20);
  const loan = price * (1 - Math.min(Math.max(down, 0), 100) / 100);
  const r = rate / 1200;
  const n = years * 12;
  const emi = n > 0 ? (r > 0 ? loan * r / (1 - Math.pow(1 + r, -n)) : loan / n) : 0;
  return (
    <div className="emiBox">
      <h3>Home loan EMI</h3>
      <div className="emiInputs">
        <label>Down payment %<input type="number" min="0" max="100" value={down} onChange={e => setDown(Number(e.target.value))} /></label>
        <label>Interest % a year<input type="number" min="0" step="0.1" value={rate} onChange={e => setRate(Number(e.target.value))} /></label>
        <label>Years<input type="number" min="1" max="30" value={years} onChange={e => setYears(Number(e.target.value))} /></label>
      </div>
      <p className="emiResult"><b>{rupees(emi)}</b> per month on a loan of {rupees(loan)}</p>
      <small>Estimate only. Your bank decides the real rate and EMI.</small>
    </div>
  );
}

export function DetailExtras({ property }) {
  const [copied, setCopied] = useState('');
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [status, setStatus] = useState('');
  const link = location.origin + location.pathname + '?property=' + property.id;
  const text = property.title + ' - ' + property.priceLabel + ' - ' + property.location + '\n' + link;

  useEffect(() => { setCopied(''); setOpen(false); setReason(''); setDetails(''); setStatus(''); }, [property.id]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied('Link copied'); }
    catch { window.prompt('Copy this link', link); }
  };

  const report = async e => {
    e.preventDefault();
    setStatus('Sending...');
    try {
      const res = await fetch(API_URL + '/reports', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ propertyId: property.id, reason, details })
      });
      const data = await res.json();
      setStatus(data.message);
      if (res.ok) setOpen(false);
    } catch { setStatus('Could not send the report'); }
  };

  return (
    <>
      <div className="shareRow">
        <a target="_blank" rel="noopener noreferrer" href={'https://wa.me/?text=' + encodeURIComponent(text)}>Share on WhatsApp</a>
        <button type="button" onClick={copy}>{copied || 'Copy link'}</button>
        <button type="button" className="reportLink" onClick={() => setOpen(!open)}>Report listing</button>
      </div>
      {open && (
        <form className="reportForm" onSubmit={report}>
          <select required value={reason} onChange={e => setReason(e.target.value)}>
            <option value="">What is wrong?</option>
            {REASONS.map(r => <option key={r}>{r}</option>)}
          </select>
          <textarea rows={2} maxLength={500} placeholder="More details (optional)" value={details} onChange={e => setDetails(e.target.value)} />
          <button type="submit">Send report</button>
        </form>
      )}
      {status && <p role="status">{status}</p>}
      {property.purpose === 'Buy' && <Emi key={property.id} price={property.price} />}
    </>
  );
}

export function ReportsButton() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const call = async (path, method = 'GET', body) => {
    const res = await fetch(API_URL + path, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('gharjod_token') },
      body: body && JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Something went wrong');
    return data;
  };
  const run = async action => {
    setError('');
    try { if (action) await action(); setRows(await call('/reports')); }
    catch (e) { setError(e.message); setRows(r => r || []); }
  };
  return (
    <>
      <button type="button" className="savedBtn" onClick={() => run()}>Reports</button>
      {rows && createPortal(
        <div className="overlay" onClick={() => setRows(null)}>
          <div className="formModal reportsPanel" onClick={e => e.stopPropagation()}>
            <button type="button" className="close" onClick={() => setRows(null)}>X</button>
            <h2>Reported listings</h2>
            {error && <p role="status">{error}</p>}
            {!error && rows.length === 0 && <p>No reports.</p>}
            {rows.map(r => (
              <div className="reportItem" key={r.id}>
                <b>{r.title || 'Deleted listing'}</b>
                <p>{r.reason}{r.details ? ': ' + r.details : ''}</p>
                <small>{r.location} | {r.status || 'deleted'} | {new Date(r.created_at).toLocaleDateString('en-IN')}</small>
                <div>
                  {r.status === 'approved' && (
                    <button type="button" onClick={() => window.confirm('Hide this listing from the website?') &&
                      run(async () => { await call('/properties/' + r.property_id + '/status', 'PATCH', { status: 'rejected' }); location.reload(); })}>Hide listing</button>
                  )}
                  <button type="button" onClick={() => run(() => call('/reports/' + r.id, 'DELETE'))}>Dismiss</button>
                </div>
              </div>
            ))}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
