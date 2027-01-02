import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { API_URL } from './api.js';
import './console.css';

const TABS = ['Overview', 'Properties', 'Enquiries', 'Users', 'Agents', 'Activity'];
const day = d => new Date(d).toLocaleDateString('en-IN');

const csv = (name, list) => {
  if (!list.length) return;
  const cell = v => '"' + String(v ?? '').replace(/^([=+@-])/, "'$1").replace(/"/g, '""') + '"';
  const keys = Object.keys(list[0]);
  const text = [keys, ...list.map(r => keys.map(k => r[k]))].map(r => r.map(cell).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' }));
  a.download = name + '.csv';
  a.click();
  URL.revokeObjectURL(a.href);
};

function Bars({ title, values }) {
  const max = Math.max(1, ...values.map(v => v[1]));
  return (
    <div className="acCard"><h3>{title}</h3>
      {values.map(([label, n]) => <div className="acBar" key={label}><span>{label}</span><i><b style={{ width: (n / max) * 100 + '%' }} /></i><em>{n}</em></div>)}
    </div>
  );
}

export default function AdminConsole() {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('Overview');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const call = async (path, method = 'GET', body) => {
    const res = await fetch(API_URL + '/console' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('gharjod_token') }, body: body && JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.message || 'Something went wrong');
    return out;
  };
  const load = async () => {
    try { setData(await call('/data')); }
    catch (e) { window.alert(e.message); }
  };
  const act = async (path, method, body, question) => {
    if (question && !window.confirm(question)) return;
    setError('');
    try { await call(path, method, body); await load(); }
    catch (e) { setError(e.message); }
  };

  if (!data) return <button type="button" className="savedBtn" onClick={load}>Console</button>;
  const { me, properties, users } = data;
  const strong = me.grade !== 'manager';
  const match = r => Object.values(r).join(' ').toLowerCase().includes(search.toLowerCase());
  const agents = users.filter(u => u.role === 'agent');
  const pending = properties.filter(p => p.status === 'pending').length;
  const list = (tab === 'Properties' ? properties : tab === 'Enquiries' ? data.leads : tab === 'Agents' ? agents : tab === 'Users' ? users : data.activity).filter(match);
  const count = (items, key, names) => names.map(n => [n, items.filter(i => i[key] === n).length]);

  return createPortal(
    <div className="ac">
      <nav>
        <strong>GharJod Admin</strong>
        {TABS.map(t => <button type="button" key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}
        <button type="button" onClick={() => setData(null)}>Close</button>
      </nav>
      <main>
        <header>
          <h2>{tab}</h2>
          {tab !== 'Overview' && <input placeholder="Search" value={search} onChange={e => setSearch(e.target.value)} />}
          {tab !== 'Overview' && strong && <button type="button" onClick={() => csv('gharjod-' + tab.toLowerCase(), list)}>Export CSV</button>}
          <button type="button" onClick={load}>Refresh</button>
        </header>
        {error && <p className="acError" role="alert">{error}</p>}
        {tab === 'Overview' && (
          <>
            {pending > 0 && <button type="button" className="acAlert" onClick={() => { setTab('Properties'); setSearch('pending'); }}>{pending} listings are waiting for approval</button>}
            {data.reports > 0 && <p className="acAlert">{data.reports} listing reports to check (use the Reports button)</p>}
            <div className="acStats">
              {[['Properties', properties.length], ['Users', users.length], ['Agents', agents.length], ['Enquiries', data.enquiries]].map(([l, n]) => <div className="acCard" key={l}><small>{l}</small><b>{n}</b></div>)}
            </div>
            <div className="acStats wide">
              <Bars title="Listings by status" values={count(properties, 'status', ['approved', 'pending', 'rejected'])} />
              <Bars title="Users by role" values={count(users, 'role', ['customer', 'agent', 'admin'])} />
            </div>
          </>
        )}
        {tab !== 'Overview' && (
          <div className="acCard acTable">
            {!list.length && <p>Nothing found.</p>}
            {tab === 'Properties' && list.map(p => (
              <div className="acRow" key={p.id}>
                <div><b>{p.title}</b><small>#{p.id} | {p.location} | {p.purpose} | {'\u20B9' + Number(p.price).toLocaleString('en-IN')} | {p.owner || 'no owner'}</small></div>
                <span className={'acTag ' + p.status}>{p.status}</span>
                {p.status !== 'approved' && <button type="button" onClick={() => act('/properties/' + p.id, 'PUT', { status: 'approved' })}>Approve</button>}
                {p.status !== 'rejected' && <button type="button" onClick={() => { const reason = window.prompt('Why is it rejected? The owner gets this by email.'); if (reason !== null) act('/properties/' + p.id, 'PUT', { status: 'rejected', reason }); }}>Reject</button>}
                {strong && <button type="button" className="danger" onClick={() => act('/properties/' + p.id, 'DELETE', null, 'Delete for ever? Its enquiries are deleted too.')}>Delete</button>}
              </div>
            ))}
            {tab === 'Enquiries' && list.map(e => (
              <div className="acRow" key={e.id}>
                <div><b>{e.name} | {e.phone}</b><small>{e.title} | listed by {e.owner || 'unknown'} | {day(e.created_at)}</small><small>{e.message}</small></div>
                <select value={e.status} onChange={x => act('/enquiries/' + e.id, 'PUT', { status: x.target.value })}>
                  {['New', 'Called', 'Visit fixed', 'Closed'].map(s => <option key={s}>{s}</option>)}
                </select>
                <label>Follow up <input type="date" key={e.follow_up || 'none'} defaultValue={e.follow_up || ''} onChange={x => { const d = x.target.value; if (!d || d >= '2000') act('/enquiries/' + e.id, 'PUT', { followUp: d }); }} /></label>
              </div>
            ))}
            {(tab === 'Users' || tab === 'Agents') && list.map(u => (
              <div className="acRow" key={u.id}>
                <div><b>{u.name}</b><small>{u.email} | {u.phone || 'no phone'} | joined {day(u.created_at)}</small></div>
                {tab === 'Agents'
                  ? strong && <button type="button" onClick={() => act('/users/' + u.id, 'PUT', { verified: !u.verified })}>{u.verified ? 'Remove badge' : 'Verify'}</button>
                  : <select value={u.role} disabled={!strong || u.id === me.id} onChange={e => act('/users/' + u.id, 'PUT', { role: e.target.value }, 'Change ' + u.email + ' to ' + e.target.value + '?')}>
                      <option value="customer">customer</option><option value="agent">agent</option><option value="admin">admin</option>
                    </select>}
                {tab === 'Users' && u.role === 'admin' && (
                  <select value={u.grade || 'super'} disabled={me.grade !== 'super' || u.id === me.id} onChange={e => act('/users/' + u.id, 'PUT', { grade: e.target.value })}>
                    <option value="super">Super Admin</option><option value="admin">Admin</option><option value="manager">Manager</option>
                  </select>
                )}
              </div>
            ))}
            {tab === 'Activity' && list.map(a => <div className="acRow" key={a.id}><div><b>{a.what}</b><small>{a.admin_name} | {new Date(a.created_at).toLocaleString('en-IN')}</small></div></div>)}
          </div>
        )}
      </main>
    </div>,
    document.body
  );
}
