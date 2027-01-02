import { getPhone } from './Phone.jsx';
import React, { useEffect, useState, useRef } from 'react';
import { homeLoan, useFormType } from './land.jsx';
import { createPortal } from 'react-dom';
import { API_URL } from './api.js';
import './biz.css';

const RS = '\u20B9';
const rupees = n => RS + Math.round(n).toLocaleString('en-IN');
const TYPES = ['Apartment', 'Villa', 'House', 'Plot', 'Farm land', 'Shop', 'Mall shop', 'Office', 'Commercial', 'Godown', 'Hotel room', 'PG'];
const call = async (path, method = 'GET', body, type = 'application/json') => {
  const res = await fetch(API_URL + path, {
    method,
    headers: { 'Content-Type': type, Authorization: 'Bearer ' + localStorage.getItem('gharjod_token') },
    body: type === 'application/json' ? body && JSON.stringify(body) : body
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Something went wrong');
  return data;
};

export async function uploadPhotos(data) {
  const urls = [];
  for (const file of data.getAll('more_photos').filter(f => f.size).slice(0, 6)) {
    const name = file.name + ' (' + (file.size / 1048576).toFixed(1) + ' MB)';
    const photoProblem = !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ? 'use a JPG, PNG or WEBP photo'
      : file.size > 3 * 1048576 ? 'it is bigger than 3 MB' : '';
    if (photoProblem) throw new Error(name + ': ' + photoProblem);
    try { urls.push((await call('/upload', 'POST', file, file.type)).url); }
    catch (error) { throw new Error(name + ' did not upload: ' + error.message); }
  }
  return urls;
}

export async function saveExtras(id, data, photos) {
  try {
    const role = JSON.parse(localStorage.getItem('gharjod_user') || '{}').role;
    if (role === 'agent') await call('/biz/me', 'PUT', { business: data.get('business_name') });
    if (data.get('down_payment')) await call('/biz/emi/' + id, 'PUT', { down: data.get('down_payment'), rate: data.get('emi_rate'), years: data.get('emi_years') });
    if (photos.length) await call('/details/' + id, 'PUT', { photos, amenities: [], furnishing: '' });
  } catch (error) {
    window.alert('The listing was saved, but some details were not: ' + error.message);
  }
}

function Fields({ business, emi, type }) {
  const ref = useRef(null);
  const chosen = useFormType(ref, type);
  return (
    <>
      <label>Business name (optional)<input name="business_name" maxLength={80} defaultValue={business} placeholder="e.g. Pavan Property Services" /></label>
      <span ref={ref} hidden />
      {homeLoan(chosen) && <>
      <label>Down payment in rupees (optional, for EMI)<input name="down_payment" type="number" min="0" step="1000" defaultValue={emi.down_payment} placeholder="e.g. 500000" /></label>
      <div className="formRow">
        <label>Interest % a year<input name="emi_rate" type="number" min="1" max="30" step="0.05" defaultValue={emi.rate || 8.5} /></label>
        <label>Loan years<input name="emi_years" type="number" min="1" max="30" defaultValue={emi.years || 20} /></label>
      </div>
      </>}
    </>
  );
}

export function NewListingFields() {
  const [business, setBusiness] = useState(null);
  const [noPhone, setNoPhone] = useState(false);
  useEffect(() => { call('/verify/mine').then(d => setNoPhone(!d.phone)).catch(() => {}); }, []);
  useEffect(() => { call('/biz/me').then(d => setBusiness(d.business)).catch(() => setBusiness('')); }, []);
  if (business === null) return null;
  return (
    <>
      {noPhone && <label>Your mobile number (buyers will call this)<input name="phone" type="tel" required pattern="[6-9][0-9]{9}" maxLength={10} /></label>}
      <Fields business={business} emi={{}} />
      <label>More photos (up to 6, max 3 MB each)<input name="more_photos" type="file" multiple accept="image/jpeg,image/png,image/webp" /></label>
    </>
  );
}

export function EditExtras({ id, type }) {
  const [form, setForm] = useState(null);
  const open = async () => {
    try { setForm({ business: (await call('/biz/me')).business, emi: await call('/biz/emi/' + id) }); }
    catch (e) { window.alert(e.message); }
  };
  const save = async e => {
    e.preventDefault();
    await saveExtras(id, new FormData(e.currentTarget), []);
    setForm(null);
  };
  return (
    <>
      <button type="button" className="savedBtn" onClick={open}>{homeLoan(type) ? 'EMI and business' : 'Business name'}</button>
      {form && createPortal(
        <div className="overlay" onClick={() => setForm(null)}>
          <div className="formModal bizModal" onClick={e => e.stopPropagation()}>
            <button type="button" className="close" onClick={() => setForm(null)}>X</button>
            <h2>{homeLoan(type) ? 'EMI and business name' : 'Business name'}</h2>
            <form className="listingForm" onSubmit={save}>
              <Fields business={form.business} emi={form.emi} type={type} />
              <button className="sellBtn submitBtn" type="submit">Save</button>
            </form>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

export function Emi({ id, price }) {
  const [down, setDown] = useState(Math.round(price * 0.2));
  const [rate, setRate] = useState(8.5);
  const [years, setYears] = useState(20);
  const [agentSet, setAgentSet] = useState(false);
  useEffect(() => {
    call('/biz/emi/' + id).then(d => {
      if (d.years) { setDown(Number(d.down_payment)); setRate(Number(d.rate)); setYears(d.years); setAgentSet(true); }
    }).catch(() => {});
  }, [id]);
  const loan = Math.max(price - down, 0);
  const r = rate / 1200;
  const n = years * 12;
  const emi = n > 0 ? (r > 0 ? loan * r / (1 - Math.pow(1 + r, -n)) : loan / n) : 0;
  return (
    <div className="emiBox">
      <h3>Home loan EMI</h3>
      {agentSet && <small>Figures suggested by the agent. You can change them.</small>}
      <div className="emiInputs">
        <label>Down payment ({RS})<input type="number" min="0" step="1000" value={down} onChange={e => setDown(Number(e.target.value))} /></label>
        <label>Interest % a year<input type="number" min="0" step="0.05" value={rate} onChange={e => setRate(Number(e.target.value))} /></label>
        <label>Years<input type="number" min="1" max="30" value={years} onChange={e => setYears(Number(e.target.value))} /></label>
      </div>
      <p className="emiResult"><b>{rupees(emi)}</b> per month on a loan of {rupees(loan)}</p>
      <small>Estimate only. Your bank decides the real rate and EMI.</small>
    </div>
  );
}

export function EnquiryWhatsApp({ property }) {
  const [sent, setSent] = useState(null);
  useEffect(() => {
    const listen = e => setSent(e.detail);
    window.addEventListener('gj-enquiry', listen);
    return () => window.removeEventListener('gj-enquiry', listen);
  }, []);
  const [number, setNumber] = useState('');
  const mine = sent?.property.id === property.id;
  useEffect(() => { setNumber(''); if (mine) getPhone(property.id).then(setNumber).catch(() => {}); }, [mine, property.id]);
  if (!mine || !number) return null;
  let phone = String(number).replace(/\D/g, '').replace(/^0+/, '');
  if (phone.length === 10) phone = '91' + phone;
  const text = ['New enquiry from GharJod', 'Property: ' + property.title + ', ' + property.location,
    'Name: ' + sent.name, 'Phone: ' + sent.phone, 'Email: ' + (sent.email || '-'), 'Message: ' + (sent.message || '-')].join('\n');
  return <a className="waSend" target="_blank" rel="noopener noreferrer" href={'https://wa.me/' + phone + '?text=' + encodeURIComponent(text)}>Also send these details to the agent on WhatsApp</a>;
}

let names;
export function BizName({ id }) {
  const [name, setName] = useState('');
  useEffect(() => {
    names ||= call('/biz/names').finally(() => setTimeout(() => { names = null; }, 2000));
    names.then(rows => setName(rows.find(r => r.id === id)?.business || '')).catch(() => {});
  }, [id]);
  return name ? <div className="bizName">Listed by {name}</div> : null;
}

export function TypeChips({ value, onPick }) {
  return (
    <div className="typeChips">
      {TYPES.map(t => (
        <button type="button" key={t} className={value === t ? 'on' : ''} onClick={() => onPick(value === t ? 'All types' : t)}>{t}</button>
      ))}
    </div>
  );
}

const loadCheckout = () => window.Razorpay ? Promise.resolve() : new Promise((done, fail) => {
  const script = document.createElement('script');
  script.src = 'https://checkout.razorpay.com/v1/checkout.js';
  script.onload = done;
  script.onerror = () => { script.remove(); fail(new Error('Could not load the payment page')); };
  document.head.appendChild(script);
});

export function Plans({ user, onJoin }) {
  const [info, setInfo] = useState(null);
  const [mine, setMine] = useState(null);
  const [agents, setAgents] = useState([]);
  const [status, setStatus] = useState('');
  const load = () => {
    call('/biz/plans').then(setInfo).catch(() => {});
    if (user?.role === 'agent') call('/biz/me').then(setMine).catch(() => {});
    else setMine(null);
    if (user?.role === 'admin') call('/biz/agents').then(setAgents).catch(e => setStatus(e.message));
    else setAgents([]);
  };
  useEffect(load, [user?.id]);
  if (!info) return null;
  const buy = async plan => {
    if (!user) return onJoin();
    setStatus('Please wait...');
    try {
      const order = await call('/biz/order', 'POST', { plan });
      await loadCheckout();
      new window.Razorpay({
        key: order.key, order_id: order.orderId, amount: order.amount, currency: 'INR', name: 'GharJod', description: info.plans[plan].name + ' plan, 30 days',
        handler: async result => {
          try { setStatus((await call('/biz/verify', 'POST', result)).message); load(); }
          catch (error) { setStatus(error.message); }
        }
      }).open();
      setStatus('');
    } catch (error) { setStatus(error.message); }
  };
  const change = async (id, plan) => {
    try { await call('/biz/agents/' + id, 'PUT', { plan }); load(); }
    catch (error) { setStatus(error.message); }
  };
  return (
    <section className="plans" id="plans">
      <h2>Plans for property agents</h2>
      {info.launch && <p><b>Free during our launch. No payment needed.</b></p>}
      {mine && <p>Your plan: <b>{info.plans[mine.plan].name}</b>. Listings used: {mine.used} of {info.plans[mine.plan].limit}.</p>}
      <div className="planGrid">
        {Object.entries(info.plans).map(([key, p]) => (
          <div className={'plan' + (mine?.plan === key ? ' current' : '')} key={key}>
            <h3>{p.name}</h3>
            <p className="planPrice">{p.price ? rupees(p.price) : 'Free'}{p.price > 0 && <small> for 30 days</small>}</p>
            <p>Up to {p.limit} property listings</p>
            {!user && <button type="button" onClick={onJoin}>Register as agent</button>}
            {user?.role === 'agent' && p.price > 0 && <button type="button" onClick={() => buy(key)}>{mine?.plan === key ? 'Renew' : 'Choose ' + p.name}</button>}
          </div>
        ))}
      </div>
      {status && <p role="status">{status}</p>}
      {!info.launch && agents.map(a => (
        <div className="planAgent" key={a.id}>
          <span>{a.name} ({a.email})</span>
          <select value={a.plan} onChange={e => change(a.id, e.target.value)}>
            {Object.entries(info.plans).map(([key, p]) => <option value={key} key={key}>{p.name}</option>)}
          </select>
        </div>
      ))}
    </section>
  );
}
