import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { API_URL } from './api.js';
import { translatePage } from './marathi.js';
import './more.css';

const TYPES = ['Apartment', 'Villa', 'House', 'Plot', 'Farm land', 'Shop', 'Mall shop', 'Office', 'Commercial', 'Godown', 'Hotel room', 'PG'];
const call = async (path, method = 'GET', body) => {
  const res = await fetch(API_URL + '/wants' + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('gharjod_token') },
    body: body && JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Something went wrong');
  return data;
};
const readLang = () => { try { return localStorage.getItem('gj_lang'); } catch { return null; } };

export function LangToggle() {
  const marathi = readLang() === 'mr';
  useEffect(() => (marathi ? translatePage() : undefined), []);
  const change = () => {
    try { localStorage.setItem('gj_lang', marathi ? 'en' : 'mr'); location.reload(); } catch { /* storage blocked */ }
  };
  return createPortal(<button type="button" className="langBtn" onClick={change}>{marathi ? 'English' : '\u092E\u0930\u093E\u0920\u0940'}</button>, document.body);
}

export function WantsLink() {
  return (
    <div className="wantsLink">
      <button type="button" onClick={() => document.getElementById('wants')?.scrollIntoView({ behavior: 'smooth' })}>I need a property</button>
    </div>
  );
}

const empty = { name: '', phone: '', purpose: 'Buy', type: 'Apartment', area: '', budget: '', consent: false };

export function Wants({ user }) {
  const [form, setForm] = useState(empty);
  const [status, setStatus] = useState('');
  const [leads, setLeads] = useState(null);
  const field = key => ({ value: form[key], onChange: e => setForm({ ...form, [key]: e.target.value }), required: true });
  const load = () => {
    if (user?.role === 'agent' || user?.role === 'admin') call('').then(setLeads).catch(() => setLeads(null));
    else setLeads(null);
  };
  useEffect(load, [user?.id]);
  const send = async e => {
    e.preventDefault();
    setStatus('Sending...');
    try {
      setStatus((await call('', 'POST', form)).message);
      setForm(empty);
      load();
    } catch (error) { setStatus(error.message); }
  };
  return (
    <section className="wants" id="wants">
      <h2>Tell us what you need</h2>
      <p>Agents will call you with matching properties.</p>
      <form onSubmit={send}>
        <label>Your name<input {...field('name')} maxLength={80} /></label>
        <label>Mobile number<input {...field('phone')} type="tel" pattern="[6-9][0-9]{9}" maxLength={10} /></label>
        <label>I want to<select {...field('purpose')}><option value="Buy">Buy</option><option value="Rent">Rent</option></select></label>
        <label>Property type<select {...field('type')}>{TYPES.map(t => <option key={t} value={t}>{t}</option>)}</select></label>
        <label>Area<input {...field('area')} maxLength={80} /></label>
        <label>Budget in rupees<input {...field('budget')} type="number" min="1" /></label>
        <label className="consent"><input type="checkbox" required checked={form.consent} onChange={e => setForm({ ...form, consent: e.target.checked })} /><span>I agree that GharJod may share my name and number with property agents.</span></label>
        <button type="submit">Send my requirement</button>
      </form>
      {status && <p role="status">{status}</p>}
      {leads && (
        <div className="leadList">
          <h3>Buyer requirements ({leads.count})</h3>
          {leads.locked && <p>{leads.need === 'plan' ? 'Take a Silver or Gold plan to see names and numbers.' : 'Names and numbers are shown to agents verified by GharJod. Contact us to get verified.'}</p>}
          {leads.rows.map(r => (
            <div className="leadItem" key={r.id}>
              <span><b>{r.name}</b> | {r.purpose} | {r.property_type} | {r.area} | {'\u20B9' + Number(r.budget).toLocaleString('en-IN')}</span>
              <span>
                <a href={'tel:+91' + r.phone}>{r.phone}</a>
                {user?.role === 'admin' && <button type="button" onClick={() => call('/' + r.id, 'DELETE').then(load)}>Remove</button>}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function QrBoard({ property, user }) {
  const [board, setBoard] = useState(null);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const link = location.origin + '/?property=' + property.id;
  const temporary = /localhost|127\.0\.0\.1|trycloudflare\.com/.test(location.host);
  const open = async () => {
    setName(user?.name || '');
    setPhone(user?.phone || '');
    setBoard(await QRCode.toDataURL(link, { width: 600, margin: 1 }));
  };
  return (
    <>
      <button type="button" className="savedBtn" onClick={open}>QR board</button>
      {board && createPortal(
        <div className="boardWrap">
          <div className="boardTools">
            {temporary && <p>This is a temporary link. Do not print boards until your website has a permanent address.</p>}
            {property.status && property.status !== 'approved' && <p>This listing is not approved yet, so the QR code will not open it.</p>}
            <input value={name} onChange={e => setName(e.target.value)} placeholder="Name or business name" />
            <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="Mobile number" />
            <button type="button" onClick={() => window.print()}>Print</button>
            <button type="button" onClick={() => setBoard(null)}>Close</button>
          </div>
          <div className="board">
            <h1>{property.purpose === 'Rent' ? '\u092D\u093E\u0921\u094D\u092F\u093E\u0928\u0947 \u0926\u0947\u0923\u0947 \u0906\u0939\u0947' : '\u0935\u093F\u0915\u0923\u0947 \u0906\u0939\u0947'}</h1>
            <h2>{property.title}</h2>
            <p>{property.location}</p>
            <img src={board} alt="QR code" />
            <p>{'\u092B\u094B\u091F\u094B \u0906\u0923\u093F \u0915\u093F\u0902\u092E\u0924 \u092A\u093E\u0939\u0923\u094D\u092F\u093E\u0938\u093E\u0920\u0940 \u0938\u094D\u0915\u0945\u0928 \u0915\u0930\u093E'}</p>
            {phone && <h3>{phone}</h3>}
            <p>{name}</p>
            <strong>GharJod</strong>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
