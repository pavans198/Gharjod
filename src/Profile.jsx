import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, User, Eye, EyeOff, Camera, Lock, Bell, ShieldCheck, LogOut, Trash2 } from 'lucide-react';
import { API_URL } from './api.js';
import { isDark, setDark } from './account.js';

const ORIGIN = API_URL.replace(/\/api\/?$/, '');
const pictureUrl = p => (p?.startsWith('/') ? ORIGIN + p : p);
const headers = type => ({ ...(type ? { 'Content-Type': type } : {}), Authorization: 'Bearer ' + localStorage.getItem('gharjod_token') });
async function call(path, method = 'GET', body, type = 'application/json') {
  const res = await fetch(API_URL + path, { method, headers: headers(body ? type : null), body: body && (type === 'application/json' ? JSON.stringify(body) : body) });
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
const date = value => (value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '-');
// crop to a small square before upload
async function shrink(file) {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.min(320, side);
  canvas.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.86));
}
const TABS = [['details', 'Profile', User], ['password', 'Password', Lock], ['alerts', 'Notifications', Bell], ['security', 'Security', ShieldCheck], ['delete', 'Delete account', Trash2]];
const empty = { current: '', next: '', confirm: '' };

export default function Profile({ onSaved }) {
  const [me, setMe] = useState(null);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('details');
  const [edit, setEdit] = useState(null);
  const [pass, setPass] = useState(empty);
  const [show, setShow] = useState(false);
  const [remove, setRemove] = useState({ password: '', confirm: '' });
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dark, setTheme] = useState(false);

  const load = async () => setMe(await call('/account/me'));
  const start = async () => {
    setOpen(true); setTab('details'); setEdit(null); setNote(null); setPass(empty); setRemove({ password: '', confirm: '' }); setMe(null); setTheme(isDark());
    try { await load(); }
    catch (error) { setNote({ text: error.message }); }
  };
  const run = async work => {
    setBusy(true); setNote(null);
    try { setNote({ ok: true, text: await work() }); }
    catch (error) { setNote({ text: error.message }); }
    finally { setBusy(false); }
  };
  const leave = (wait = 0) => setTimeout(() => {
    window.gjLogout?.();
    localStorage.removeItem('gharjod_token');
    localStorage.removeItem('gharjod_user');
    window.location.reload();
  }, wait);

  const saveDetails = e => {
    e.preventDefault();
    run(async () => {
      if (edit.phone && !/^[6-9][0-9]{9}$/.test(edit.phone)) throw new Error('Enter a 10 digit mobile number');
      const result = await call('/profile', 'PUT', edit);
      const user = { ...JSON.parse(localStorage.getItem('gharjod_user')), name: edit.name.trim() };
      localStorage.setItem('gharjod_user', JSON.stringify(user));
      onSaved(user);
      setEdit(null);
      await load();
      return result.message;
    });
  };
  const savePhoto = e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    run(async () => {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Choose a JPG, PNG or WEBP photo');
      const result = await call('/account/photo', 'POST', await shrink(file), 'image/jpeg');
      await load();
      return result.message;
    });
  };
  const savePassword = e => {
    e.preventDefault();
    run(async () => {
      if (pass.next.length < 8 || !/[A-Za-z]/.test(pass.next) || !/[0-9]/.test(pass.next)) throw new Error('Password needs 8 or more characters with letters and numbers');
      if (pass.next !== pass.confirm) throw new Error('The two passwords do not match');
      await call('/profile/password', 'PUT', { current: pass.current, next: pass.next });
      leave(2000);
      return 'Password changed. Please log in again.';
    });
  };
  const setupPassword = () => run(async () => (await call('/auth/forgot', 'POST', { email: me.email })).message);
  const toggle = key => run(async () => {
    const next = { notifyEnquiry: me.notifyEnquiry, notifyCopy: me.notifyCopy, [key]: !me[key] };
    const result = await call('/account/notifications', 'PUT', next);
    setMe({ ...me, ...next });
    return result.message;
  });
  const logoutAll = () => {
    if (!window.confirm('Log out from every phone and computer, including this one?')) return;
    run(async () => { const r = await call('/account/logout-all', 'POST'); leave(1500); return r.message; });
  };
  const deleteAccount = e => {
    e.preventDefault();
    if (!window.confirm('Delete your account and your listings for ever? This cannot be undone.')) return;
    run(async () => { const r = await call('/account', 'DELETE', remove); leave(2000); return r.message; });
  };

  const field = (key, label) => (
    <label>{label}
      <input type={show ? 'text' : 'password'} required maxLength={72} autoComplete={key === 'current' ? 'current-password' : 'new-password'} value={pass[key]} onChange={e => setPass({ ...pass, [key]: e.target.value })} />
    </label>
  );
  const switchRow = (key, title, text) => (
    <label className="switchRow">
      <span><b>{title}</b><small>{text}</small></span>
      <input type="checkbox" role="switch" checked={me[key]} disabled={busy} onChange={() => toggle(key)} />
    </label>
  );

  return (
    <>
      <button type="button" className="profileBtn" onClick={start} aria-label="My profile"><User size={18} /></button>
      {open && createPortal(
        <div className="overlay" onClick={() => setOpen(false)}>
          <div className="dash" role="dialog" aria-modal="true" aria-label="My account" onClick={e => e.stopPropagation()}>
            <button type="button" className="close" aria-label="Close" onClick={() => setOpen(false)}><X /></button>
            {!me ? <div className="dashWait">{note ? <p className="dashNote">{note.text}</p> : <i className="spinner" aria-label="Loading" />}</div> : (
              <>
                <aside>
                  <label className="avatarPick" title="Change photo">
                    {me.picture ? <img src={pictureUrl(me.picture)} alt="" referrerPolicy="no-referrer" /> : <span>{me.name.charAt(0).toUpperCase()}</span>}
                    <i><Camera size={14} /></i>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={savePhoto} disabled={busy} aria-label="Change profile photo" />
                  </label>
                  <h2>{me.name}</h2>
                  <p>{me.role}</p>
                  <nav>
                    {TABS.map(([key, text, Icon]) => (
                      <button type="button" key={key} className={tab === key ? 'on' : ''} onClick={() => { setTab(key); setNote(null); }}><Icon size={16} />{text}</button>
                    ))}
                    <button type="button" onClick={() => leave()}><LogOut size={16} />Logout</button>
                  </nav>
                </aside>
                <section>
                  {tab === 'details' && (
                    <form className="listingForm" onSubmit={saveDetails}>
                      <h3>Profile details</h3>
                      <label>Full name<input required maxLength={120} readOnly={!edit} value={edit ? edit.name : me.name} onChange={e => setEdit({ ...edit, name: e.target.value })} /></label>
                      <label>Mobile number<input type="tel" inputMode="numeric" maxLength={10} readOnly={!edit} placeholder="Not added" value={edit ? edit.phone : tenDigits(me.phone)} onChange={e => setEdit({ ...edit, phone: e.target.value.replace(/\D/g, '') })} /></label>
                      <label>Email address<input readOnly value={me.email} /></label>
                      <dl>
                        <div><dt>User ID</dt><dd>{me.userId}</dd></div>
                        <div><dt>Member since</dt><dd>{date(me.createdAt)}</dd></div>
                        <div><dt>Google account</dt><dd>{me.google ? 'Connected' : 'Not connected'}</dd></div>
                      </dl>
                      {edit
                        ? <div className="dashRow"><button key="save" className="sellBtn submitBtn" type="submit" disabled={busy} aria-busy={busy}>Save changes</button><button type="button" className="ghost" onClick={() => setEdit(null)}>Cancel</button></div>
                        : <button key="edit" type="button" className="ghost" onClick={() => { setEdit({ name: me.name, phone: tenDigits(me.phone) }); setNote(null); }}>Edit profile</button>}
                    </form>
                  )}
                  {tab === 'password' && (me.hasPassword ? (
                    <form className="listingForm" onSubmit={savePassword}>
                      <h3>Change password</h3>
                      {field('current', 'Current password')}
                      {field('next', 'New password')}
                      <div className={'meter s' + score(pass.next)}><i /><i /><i /><i /></div>
                      {field('confirm', 'Confirm new password')}
                      <button type="button" className="linkBtn" onClick={() => setShow(!show)}>{show ? <EyeOff size={15} /> : <Eye size={15} />} {show ? 'Hide passwords' : 'Show passwords'}</button>
                      <button className="sellBtn submitBtn" type="submit" disabled={busy} aria-busy={busy}>Change password</button>
                    </form>
                  ) : (
                    <div className="listingForm">
                      <h3>Set a password</h3>
                      <p>You sign in with Google. To also use a password, we can email you a link.</p>
                      <button type="button" className="ghost" disabled={busy} onClick={setupPassword}>Email me the link</button>
                    </div>
                  ))}
                  {tab === 'alerts' && (
                    <div className="listingForm">
                      <h3>Notification settings</h3>
                      {!me.mail && <p>Email is not set up on the server yet, so nothing is sent.</p>}
                      {me.role === 'agent' && switchRow('notifyEnquiry', 'New enquiry', 'Email me when someone asks about my property')}
                      {switchRow('notifyCopy', 'Enquiry receipt', 'Email me when I send an enquiry')}
                    </div>
                  )}
                  {tab === 'security' && (
                    <div className="listingForm">
                      <h3>Account security</h3>
                      <dl>
                        <div><dt>Email</dt><dd>{me.emailVerified ? 'Verified' : 'Not verified yet'}</dd></div>
                        <div><dt>Sign-in methods</dt><dd>{[me.hasPassword && 'Password', me.google && 'Google', me.mail && 'Email code'].filter(Boolean).join(', ')}</dd></div>
                        <div><dt>Last login</dt><dd>{date(me.lastLogin)}</dd></div>
                      </dl>
                      <label className="switchRow">
                        <span><b>Dark mode</b><small>Easier on the eyes at night</small></span>
                        <input type="checkbox" role="switch" checked={dark} onChange={e => { setDark(e.target.checked); setTheme(e.target.checked); }} />
                      </label>
                      <button type="button" className="ghost" disabled={busy} onClick={logoutAll}>Log out of all devices</button>
                    </div>
                  )}
                  {tab === 'delete' && (
                    <form className="listingForm" onSubmit={deleteAccount}>
                      <h3>Delete account</h3>
                      <p>Your account, listings and enquiries are removed for ever.</p>
                      {me.hasPassword && <label>Your password<input type="password" required autoComplete="current-password" value={remove.password} onChange={e => setRemove({ ...remove, password: e.target.value })} /></label>}
                      <label>Type DELETE to confirm<input required value={remove.confirm} onChange={e => setRemove({ ...remove, confirm: e.target.value })} /></label>
                      <button className="danger" type="submit" disabled={busy || remove.confirm !== 'DELETE'}>Delete my account</button>
                    </form>
                  )}
                  {note && <p role="status" className={note.ok ? 'dashNote ok' : 'dashNote'}>{note.text}</p>}
                </section>
              </>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
