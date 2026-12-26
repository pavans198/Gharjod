import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, User } from 'lucide-react';
import { API_URL } from './api.js';

async function call(path, method, body) {
  const res = await fetch(API_URL + '/profile' + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('gharjod_token') },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}

export default function Profile({ onSaved }) {
  const [info, setInfo] = useState(null);
  const [note, setNote] = useState('');

  const open = async () => {
    setNote('');
    try { setInfo(await call('', 'GET')); }
    catch (error) { window.alert(error.message); }
  };

  const saveProfile = async e => {
    e.preventDefault();
    try {
      const result = await call('', 'PUT', { name: info.name, phone: info.phone });
      const user = { ...JSON.parse(localStorage.getItem('gharjod_user')), name: info.name.trim() };
      localStorage.setItem('gharjod_user', JSON.stringify(user));
      onSaved(user);
      setNote(result.message);
    } catch (error) { setNote(error.message); }
  };

  const savePassword = async e => {
    e.preventDefault();
    const form = e.target;
    const data = new FormData(form);
    try {
      const result = await call('/password', 'PUT', { current: data.get('current'), next: data.get('next') });
      form.reset();
      setNote(result.message);
    } catch (error) { setNote(error.message); }
  };

  return (
    <>
      <button type="button" className="profileBtn" onClick={open} aria-label="My profile">
        <User size={18} />
      </button>
      {info && createPortal(
        <div className="overlay" onClick={() => setInfo(null)}>
          <div className="formModal" onClick={e => e.stopPropagation()}>
            <button className="close" onClick={() => setInfo(null)}><X /></button>
            <h2>My profile</h2>
            <p className="formIntro">{info.email} ({info.role})</p>
            {note && <p className="note">{note}</p>}
            <form className="listingForm" onSubmit={saveProfile}>
              <label>Name
                <input required value={info.name} onChange={e => setInfo({ ...info, name: e.target.value })} />
              </label>
              <label>Phone
                <input value={info.phone || ''} onChange={e => setInfo({ ...info, phone: e.target.value })} />
              </label>
              <button className="sellBtn submitBtn" type="submit">Save profile</button>
            </form>
            <form className="listingForm" onSubmit={savePassword}>
              <label>Current password
                <input type="password" name="current" required autoComplete="current-password" />
              </label>
              <label>New password
                <input type="password" name="next" required minLength="8" autoComplete="new-password" />
              </label>
              <button className="sellBtn submitBtn" type="submit">Change password</button>
            </form>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
