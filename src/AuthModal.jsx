import React, { useEffect, useState } from 'react';
import { X, Eye, EyeOff } from 'lucide-react';
import { API_URL } from './api.js';
import './auth.css';
import './account.js';
import GoogleButton from './GoogleButton.jsx';

const score = p => [p.length >= 8, /[A-Za-z]/.test(p) && /[0-9]/.test(p), p.length >= 12, /[^A-Za-z0-9]/.test(p)].filter(Boolean).length;

export default function AuthModal({ mode, onClose, onSuccess }) {
  const [tab, setTab] = useState(mode || 'login');
  const [form, setForm] = useState({ name: '', phone: '', email: '', password: '', confirm: '', role: 'customer', id: '', code: '' });
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [otpOn, setOtpOn] = useState(false);
  const [byCode, setByCode] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [remember, setRemember] = useState(true);
  const [terms, setTerms] = useState(false);
  const [link, setLink] = useState(null);
  const join = tab === 'register';
  const codeLogin = !join && byCode;
  const target = join ? form.email.trim().toLowerCase() : form.id.trim().toLowerCase();
  const waiting = Boolean(sentTo) && sentTo === target;
  const field = key => ({ value: form[key], onChange: e => setForm({ ...form, [key]: e.target.value }) });
  const secret = key => ({ ...field(key), type: show ? 'text' : 'password', required: true, onKeyUp: e => setCaps(e.getModifierState('CapsLock')) });
  const clear = () => { setError(''); setNotice(''); setSentTo(''); setForm(f => ({ ...f, password: '', confirm: '', code: '' })); };
  const change = next => { setTab(next); setByCode(false); setLink(null); clear(); };
  const strength = score(form.password);

  useEffect(() => { fetch(API_URL + '/otp/status').then(r => r.json()).then(d => setOtpOn(Boolean(d.on))).catch(() => {}); }, []);

  const post = async (path, body) => {
    let res;
    try { res = await fetch(API_URL + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
    catch { throw new Error('Could not reach the server. Check your internet and try again.'); }
    const data = await res.json().catch(() => null);
    if (!data) throw new Error('The server is starting. Please try again in a minute.');
    if (!res.ok && data.needCode) {
      const adminCode = window.prompt(data.message);
      if (adminCode) return post(path, { ...body, adminCode });
    }
    if (!res.ok) throw Object.assign(new Error(data.message || 'Authentication failed'), data);
    return data;
  };
  const done = data => {
    localStorage.setItem('gharjod_token', data.token);
    localStorage.setItem('gharjod_user', JSON.stringify(data.user));
    onSuccess(data.user);
  };
  const sendCode = async () => {
    const data = await post('/otp/send', { id: target, purpose: join ? 'register' : 'login' });
    setSentTo(target);
    setNotice(data.message);
  };
  const run = async work => {
    setError(''); setNotice(''); setLoading(true);
    try { await work(); }
    catch (err) { setError(err.message || 'Something went wrong'); }
    finally { setLoading(false); }
  };

  const google = (credential, password) => run(async () => {
    try { done(await post('/account/google', { credential, password, role: form.role, terms: join && terms, remember })); }
    catch (err) {
      if (err.link) setLink(credential);
      if (err.signup) change('register');
      throw err;
    }
  });

  function submit(e) {
    e.preventDefault();
    const { name, phone, email, password, confirm, role, code } = form;
    if (join) {
      if (!/^[6-9][0-9]{9}$/.test(phone)) return setError('Enter a 10 digit mobile number');
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return setError('Password needs 8 or more characters with letters and numbers');
      if (password !== confirm) return setError('The two passwords do not match');
      if (!terms) return setError('Please accept the Terms and Privacy Policy');
    }
    if (link) return google(link, password);
    run(async () => {
      if ((codeLogin || (join && otpOn)) && !waiting) return sendCode();
      if (codeLogin) return done(await post('/otp/login', { id: target, code, remember }));
      if (join) await post('/auth/register', { name, email, phone, password, role, otp: code, terms });
      try { done(await post('/auth/login', { email, password, remember })); }
      catch (err) {
        if (!join) throw err;
        change('login');
        setNotice('Account created. Please log in.');
      }
    });
  }

  const eye = (
    <button type="button" className="eye" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>
      {show ? <EyeOff size={17} /> : <Eye size={17} />}
    </button>
  );
  const label = loading ? 'Please wait...' : link ? 'Connect Google' : (codeLogin || (join && otpOn)) && !waiting ? 'Send code' : join ? 'Create account' : 'Login';

  return (
    <div className="overlay" onClick={onClose}>
      <div className="formModal authModal pro" onClick={e => e.stopPropagation()}>
        <button type="button" className="close" aria-label="Close" onClick={onClose}><X /></button>
        <div className="authBrand"><img src="/gharjod.svg" alt="" width="40" height="40" /><b>Ghar<i>Jod</i></b></div>
        <h2>{join ? 'Create your account' : 'Welcome back'}</h2>
        <p className="formIntro">{join ? 'Find a home or list your property.' : 'Log in to your GharJod account.'}</p>
        <div className="authTabs">
          <button type="button" className={join ? '' : 'active'} onClick={() => change('login')}>Login</button>
          <button type="button" className={join ? 'active' : ''} onClick={() => change('register')}>Register</button>
        </div>
        {join && (
          <div className="roles">
            {[['customer', 'I want a property'], ['agent', 'I list properties']].map(([value, text]) => (
              <button type="button" key={value} className={form.role === value ? 'on' : ''} onClick={() => setForm({ ...form, role: value })}>{text}</button>
            ))}
          </div>
        )}
        {join && (
          <label className="check"><input type="checkbox" checked={terms} onChange={e => setTerms(e.target.checked)} />
            <span>I accept the <a href="/terms.html" target="_blank">Terms &amp; Conditions</a> and <a href="/privacy.html" target="_blank">Privacy Policy</a></span>
          </label>
        )}
        <GoogleButton key={tab} onCredential={credential => google(credential)} onMessage={setError} />
        <form className="listingForm" onSubmit={submit}>
          {join && (
            <>
              <label>Full name<input {...field('name')} required maxLength={120} autoComplete="name" /></label>
              <label>Mobile number<input {...field('phone')} required type="tel" inputMode="numeric" maxLength={10} autoComplete="tel-national" /></label>
            </>
          )}
          {codeLogin
            ? <label>Email or mobile number<input {...field('id')} required maxLength={190} autoComplete="username" /></label>
            : <label>Email<input {...field('email')} required type="email" autoComplete="email" /></label>}
          {!codeLogin && (
            <label>Password
              <span className="pass"><input {...secret('password')} maxLength={72} autoComplete={join ? 'new-password' : 'current-password'} />{eye}</span>
            </label>
          )}
          {!codeLogin && caps && <small className="caps">Caps Lock is on</small>}
          {join && (
            <>
              <div className={'meter s' + strength}><i /><i /><i /><i /></div>
              <small>{form.password ? ['Too short', 'Weak', 'Fair', 'Good', 'Strong'][strength] : 'Use 8 or more characters with letters and numbers'}</small>
              <label>Confirm password<input {...secret('confirm')} maxLength={72} autoComplete="new-password" /></label>
            </>
          )}
          {waiting && (
            <>
              <label>6 digit code from your email<input {...field('code')} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" /></label>
              <button type="button" className="linkBtn" disabled={loading} onClick={() => run(sendCode)}>Send a new code</button>
            </>
          )}
          {!join && otpOn && (
            <button type="button" className="linkBtn" onClick={() => { setByCode(!byCode); clear(); }}>{byCode ? 'Login with password' : 'Login with OTP (email or mobile number)'}</button>
          )}
          {!join && (
            <div className="authRow">
              <label className="check"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} /><span>Remember me</span></label>
              {!byCode && <button type="button" className="linkBtn" onClick={() => { onClose(); window.dispatchEvent(new Event('gj-forgot')); }}>Forgot password?</button>}
            </div>
          )}
          {notice && <p role="status" className="notice">{notice}</p>}
          {error && <div className="authError" role="alert">{error}</div>}
          <button className="sellBtn submitBtn" type="submit" disabled={loading} aria-busy={loading}>{label}</button>
        </form>
        <p className="authFoot">{join ? 'Already have an account?' : 'New to GharJod?'} <button type="button" className="linkBtn" onClick={() => change(join ? 'login' : 'register')}>{join ? 'Log in' : 'Sign up'}</button></p>
        {!join && <p className="authFoot"><a href="/terms.html" target="_blank">Terms &amp; Conditions</a> &middot; <a href="/privacy.html" target="_blank">Privacy Policy</a></p>}
      </div>
    </div>
  );
}
