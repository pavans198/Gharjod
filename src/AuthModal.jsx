import React, { useState } from 'react';
import { X, LogIn, UserPlus, Eye, EyeOff } from 'lucide-react';
import { API_URL } from './api.js';
import './auth.css';

const score = p => [p.length >= 8, /[A-Za-z]/.test(p) && /[0-9]/.test(p), p.length >= 12, /[^A-Za-z0-9]/.test(p)].filter(Boolean).length;

export default function AuthModal({ mode, onClose, onSuccess }) {
  const [tab, setTab] = useState(mode || 'login');
  const [form, setForm] = useState({ name: '', phone: '', email: '', password: '', confirm: '', role: 'customer' });
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const join = tab === 'register';
  const field = key => ({ value: form[key], onChange: e => setForm({ ...form, [key]: e.target.value }) });
  const secret = key => ({ ...field(key), type: show ? 'text' : 'password', required: true, onKeyUp: e => setCaps(e.getModifierState('CapsLock')) });
  const change = next => { setTab(next); setError(''); setNotice(''); setForm(f => ({ ...f, password: '', confirm: '' })); };
  const strength = score(form.password);

  const post = async (path, body) => {
    let res;
    try { res = await fetch(API_URL + '/auth/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
    catch { throw new Error('Could not reach the server. Check your internet and try again.'); }
    const data = await res.json().catch(() => null);
    if (!data) throw new Error('The server is starting. Please try again in a minute.');
    if (!res.ok) throw new Error(data.message || 'Authentication failed');
    return data;
  };

  async function submit(e) {
    e.preventDefault();
    setError(''); setNotice('');
    const { name, phone, email, password, confirm, role } = form;
    if (join) {
      if (!/^[6-9][0-9]{9}$/.test(phone)) return setError('Enter a 10 digit mobile number');
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return setError('Password needs 8 or more characters with letters and numbers');
      if (password !== confirm) return setError('The two passwords do not match');
    }
    setLoading(true);
    try {
      if (join) await post('register', { name, email, phone, password, role });
      let data;
      try { data = await post('login', { email, password }); }
      catch (err) {
        if (!join) throw err;
        change('login');
        return setNotice('Account created. Please log in.');
      }
      localStorage.setItem('gharjod_token', data.token);
      localStorage.setItem('gharjod_user', JSON.stringify(data.user));
      onSuccess(data.user);
    } catch (err) {
      setError(err.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  const eye = (
    <button type="button" className="eye" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>
      {show ? <EyeOff size={17} /> : <Eye size={17} />}
    </button>
  );

  return (
    <div className="overlay" onClick={onClose}>
      <div className="formModal authModal pro" onClick={e => e.stopPropagation()}>
        <button type="button" className="close" aria-label="Close" onClick={onClose}><X /></button>
        <div className="authIcon">{join ? <UserPlus /> : <LogIn />}</div>
        <h2>{join ? 'Create your account' : 'Welcome back'}</h2>
        <p className="formIntro">{join ? 'Find a home or list your property.' : 'Log in to your GharJod account.'}</p>
        <div className="authTabs">
          <button type="button" className={join ? '' : 'active'} onClick={() => change('login')}>Login</button>
          <button type="button" className={join ? 'active' : ''} onClick={() => change('register')}>Register</button>
        </div>
        <form className="listingForm" onSubmit={submit}>
          {join && (
            <>
              <div className="roles">
                {[['customer', 'I want a property'], ['agent', 'I list properties']].map(([value, text]) => (
                  <button type="button" key={value} className={form.role === value ? 'on' : ''} onClick={() => setForm({ ...form, role: value })}>{text}</button>
                ))}
              </div>
              <label>Full name<input {...field('name')} required maxLength={120} autoComplete="name" /></label>
              <label>Mobile number<input {...field('phone')} required type="tel" inputMode="numeric" maxLength={10} autoComplete="tel-national" /></label>
            </>
          )}
          <label>Email<input {...field('email')} required type="email" autoComplete="email" /></label>
          <label>Password
            <span className="pass"><input {...secret('password')} maxLength={72} autoComplete={join ? 'new-password' : 'current-password'} />{eye}</span>
          </label>
          {caps && <small className="caps">Caps Lock is on</small>}
          {join && (
            <>
              <div className={'meter s' + strength}><i /><i /><i /><i /></div>
              <small>{form.password ? ['Too short', 'Weak', 'Fair', 'Good', 'Strong'][strength] : 'Use 8 or more characters with letters and numbers'}</small>
              <label>Confirm password<input {...secret('confirm')} maxLength={72} autoComplete="new-password" /></label>
              <p className="formIntro">By creating an account you agree to our <a href="/terms.html" target="_blank">Terms</a> and <a href="/privacy.html" target="_blank">Privacy Policy</a>.</p>
            </>
          )}
          {!join && (
            <button type="button" className="linkBtn" onClick={() => { onClose(); window.dispatchEvent(new Event('gj-forgot')); }}>Forgot password?</button>
          )}
          {notice && <p role="status" className="notice">{notice}</p>}
          {error && <div className="authError" role="alert">{error}</div>}
          <button className="sellBtn submitBtn" type="submit" disabled={loading}>{loading ? 'Please wait...' : join ? 'Create account' : 'Login'}</button>
        </form>
      </div>
    </div>
  );
}
