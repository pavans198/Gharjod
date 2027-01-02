import React, { useEffect, useState } from 'react';
import { API_URL } from './api.js';

const WHATSAPP = '919699327891';
const call = async (path, method = 'GET', body) => {
  const res = await fetch(API_URL + '/verify' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('gharjod_token') }, body: body && JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Something went wrong');
  return data;
};

export function VerifyMine() {
  const [me, setMe] = useState(null);
  useEffect(() => { call('/mine').then(setMe).catch(() => {}); }, []);
  if (!me) return null;
  if (!me.phone) return <AddNumber onSaved={() => call('/mine').then(setMe)} />;
  if (me.verified) return <p style={{ color: '#0f7a55', fontWeight: 700 }}>\u2714 {me.phone} is verified</p>;
  return (
    <p>
      <a className="savedBtn" target="_blank" rel="noopener noreferrer" href={'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent('GharJod verify: ' + me.code)}>Verify {me.phone} on WhatsApp</a>
      <br /><small>Send the message from this same number. We will check it and mark it verified.</small>
    </p>
  );
}

function AddNumber({ onSaved }) {
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const save = async () => {
    try { await call('/phone', 'POST', { phone }); onSaved(); }
    catch (e) { setError(e.message); }
  };
  return (
    <p>
      <b>Buyers cannot call you without a number.</b><br />
      <input type="tel" maxLength={10} placeholder="10 digit mobile number" value={phone} onChange={e => setPhone(e.target.value)} />{' '}
      <button type="button" className="savedBtn" onClick={save}>Save number</button>
      {error && <small role="alert"> {error}</small>}
    </p>
  );
}

let badges;
export function NumberBadge({ id }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    badges ||= call('/badges').finally(() => setTimeout(() => { badges = null; }, 2000));
    badges.then(ids => setOn(ids.includes(id))).catch(() => {});
  }, [id]);
  return on ? <div style={{ color: '#0f7a55', fontSize: 13, fontWeight: 700 }}>\u2714 Verified number</div> : null;
}

export function Numbers() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const load = () => call('/pending').then(setRows).catch(e => setError(e.message));
  useEffect(() => { load(); }, []);
  const verify = async u => {
    if (!window.confirm('Did the message with code ' + u.code + ' come from ' + u.phone + '?')) return;
    try { setError(''); await call('/' + u.id, 'PUT', { phone: u.phone }); } catch (e) { setError(e.message); }
    load();
  };
  return (
    <div className="acCard">
      <p>Press Verified only when the WhatsApp message has this code AND comes from this number.</p>
      {error && <p className="acError" role="alert">{error}</p>}
      {rows && !rows.length && <p>No numbers waiting.</p>}
      {rows?.map(u => (
        <div className="acRow" key={u.id}>
          <div><b>{u.name}</b><small>{u.phone} | code {u.code}</small></div>
          <button type="button" onClick={() => verify(u)}>Verified</button>
        </div>
      ))}
    </div>
  );
}
