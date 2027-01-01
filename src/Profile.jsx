import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, User, Eye, EyeOff } from 'lucide-react';
import { API_URL } from './api.js';
import './profile.css';

async function call(path, method, body) {
  const res = await fetch(API_URL + '/profile' + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('gharjod_token') },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => null);
  if (!data) throw new Error('The server is starting. Please try again in a minute.');
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}

const tenDigits = value => {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
};
const score = p => [p.length >= 8, /[A-Za-z]/.test(p) && /[0-9]/.test(p), p.length >= 12, /[^A-Za-z0-9]/.test(p)].filter(Boolean).length;
const empty = { current: '', next: '', confirm: '' };

export default function Profile({ onSaved }) {
  const [info, setInfo] = useState(null);
  const [pass, setPass] = useState(empty);
  const [show, setShow] = useState(false);
  const [note, setNote] = useState({});
  const [busy, setBusy] = useState(false);

  const open = async () => {
    setNote({}); setPass(empty); setShow(false);
    try {
      const data = await call('', 'GET');
      setInfo({ ...data, phone: tenDigits(data.phone) });
    } catch (error) { window.alert(error.message); }
  };

  const run = async (part, work) => {
    setBusy(true); setNote({});
    try { setNote({ part, ok: true, text: await work() }); }
    catch (error) { setNote({ part, text: error.message }); }
    finally { setBusy(false); }
  };

  const saveProfile = e => {
    e.preventDefault();
    run('info', async () => {
      if (info.phone && !/^[6-9][0-9]{9}$/.test(info.phone)) throw new Error('Enter a 10 digit mobile number');
      const result = await call('', 'PUT', { name: info.name, phone: info.phone });
      const user = { ...JSON.parse(localStorage.getItem('gharjod_user')), name: info.name.trim() };
      localStorage.setItem('gharjod_user', JSON.stringify(user));
      onSaved(user);
      return result.message;
    });
  };

  const savePassword = e => {
    e.preventDefault();
    run('pass', async () => {
      if (pass.next.length < 8 || !/[A-Za-z]/.test(pass.next) || !/[0-9]/.test(pass.next)) throw new Error('Password needs 8 or more characters with letters and numbers');
      if (pass.next !== pass.confirm) throw new Error('The two passwords do not match');
      await call('/password', 'PUT', { current: pass.current, next: pass.next });
      // the old login stops working after a password change
      setTimeout(() => {
        localStorage.removeItem('gharjod_token');
        localStorage.removeItem('gharjod_user');
        window.location.reload();
      }, 2500);
      return 'Password changed. Please log in again.';
    });
  };

  const secret = (key, label, auto) => (
    <label>{label}
      <input type={show ? 'text' : 'password'} required maxLength={72} autoComplete={auto} value={pass[key]} onChange={e => setPass({ ...pass, [key]: e.target.value })} />
    </label>
  );
  const message = part => note.part === part && <p role="status" className={note.ok ? 'profileNote ok' : 'profileNote'}>{note.text}</p>;

  return (
    <>
      <button type="button" className="profileBtn" onClick={open} aria-label="My profile">
        <User size={18} />
      </button>
      {info && createPortal(
        <div className="overlay" onClick={() => setInfo(null)}>
          <div className="formModal profileBox" onClick={e => e.stopPropagation()}>
            <button type="button" className="close" aria-label="Close" onClick={() => setInfo(null)}><X /></button>
            <div className="profileHead">
              <span className="profileAvatar">{(info.name || '?').charAt(0).toUpperCase()}</span>
              <div>
                <h2>My profile</h2>
                <p>{info.email}</p>
                <span className="profileRole">{info.role}</span>
              </div>
            </div>
            <form className="listingForm profileCard" onSubmit={saveProfile}>
              <h3>Personal details</h3>
              <label>Name
                <input required maxLength={120} value={info.name} onChange={e => setInfo({ ...info, name: e.target.value })} />
              </label>
              <label>Mobile number
                <input type="tel" inputMode="numeric" maxLength={10} placeholder="10 digit number" value={info.phone} onChange={e => setInfo({ ...info, phone: e.target.value.replace(/\D/g, '') })} />
              </label>
              {message('info')}
              <button className="sellBtn submitBtn" type="submit" disabled={busy}>Save profile</button>
            </form>
            <form className="listingForm profileCard" onSubmit={savePassword}>
              <h3>Change password</h3>
              {secret('current', 'Current password', 'current-password')}
              {secret('next', 'New password', 'new-password')}
              <div className={'profileMeter s' + score(pass.next)}><i /><i /><i /><i /></div>
              {secret('confirm', 'Confirm new password', 'new-password')}
              <button type="button" className="profileShow" onClick={() => setShow(!show)}>
                {show ? <EyeOff size={16} /> : <Eye size={16} />} {show ? 'Hide passwords' : 'Show passwords'}
              </button>
              {message('pass')}
              <button className="sellBtn submitBtn" type="submit" disabled={busy}>Change password</button>
            </form>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
