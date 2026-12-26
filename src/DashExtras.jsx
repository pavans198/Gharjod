import React, { useEffect, useState } from 'react';
import { API_URL } from './api.js';

const rupees = n => '\u20b9' + Number(n || 0).toLocaleString('en-IN');
const day = d => new Date(d).toLocaleDateString('en-IN');

const Tile = ({ label, value }) => (
  <div className="tile"><span>{label}</span><b>{value}</b></div>
);

function Bars({ title, rows }) {
  const total = rows.reduce((sum, r) => sum + r[1], 0) || 1;
  return (
    <div className="panel">
      <h3>{title}</h3>
      {rows.map(([label, value, color]) => (
        <div className="barRow" key={label}>
          <span>{label}</span>
          <div className="barTrack"><i style={{ width: (value / total * 100) + '%', background: color }} /></div>
          <b>{value}</b>
        </div>
      ))}
    </div>
  );
}

export function AgentExtras({ listings, enquiries, onAdd }) {
  const count = s => listings.filter(p => p.status === s).length;
  const value = listings.filter(p => p.status === 'approved' && p.purpose === 'Buy').reduce((sum, p) => sum + Number(p.price), 0);
  const week = enquiries.filter(q => Date.now() - new Date(q.created_at) < 7 * 864e5).length;
  return (
    <div className="extras">
      <div className="quickRow"><button className="gold" onClick={onAdd}>+ Add new property</button></div>
      <div className="tileRow">
        <Tile label="Approved sale value" value={rupees(value)} />
        <Tile label="Enquiries this week" value={week} />
        <Tile label="Approval rate" value={listings.length ? Math.round(count('approved') / listings.length * 100) + '%' : '-'} />
      </div>
      <Bars title="Listing status" rows={[['Approved', count('approved'), '#2f7d56'], ['Pending', count('pending'), '#d19a2e'], ['Rejected', count('rejected'), '#b4483f']]} />
    </div>
  );
}

export function CustomerExtras({ properties, saved, onBrowse, onOpen }) {
  const picks = properties.filter(p => !saved.includes(p.id)).slice(0, 3);
  return (
    <div className="extras">
      <div className="quickRow"><button className="gold" onClick={onBrowse}>Browse properties</button></div>
      <div className="panel">
        <h3>Recommended for you</h3>
        {picks.length === 0 ? <p>No properties to suggest yet.</p> : (
          <div className="pickGrid">
            {picks.map(p => (
              <button key={p.id} onClick={() => onOpen(p)}>
                <img src={p.image} alt="" />
                <b>{p.priceLabel}</b>
                <span>{p.title}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminExtras({ refreshKey }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    fetch(API_URL + '/admin/stats', { headers: { Authorization: 'Bearer ' + localStorage.getItem('gharjod_token') } })
      .then(res => res.ok ? res.json() : Promise.reject(new Error('Could not load statistics')))
      .then(setData)
      .catch(e => setError(e.message));
  }, [refreshKey]);
  if (error) return <p className="dashboardMessage dashboardError">{error}</p>;
  if (!data) return <p className="dashboardMessage">Loading statistics...</p>;
  const get = (rows, key, name) => Number(rows.find(r => r[key] === name)?.total || 0);
  const role = n => get(data.users, 'role', n);
  const status = n => get(data.listings, 'status', n);
  return (
    <div className="extras">
      <div className="tileRow">
        <Tile label="Customers" value={role('customer')} />
        <Tile label="Agents" value={role('agent')} />
        <Tile label="Live listings" value={status('approved')} />
        <Tile label="Enquiries" value={data.enquiries} />
      </div>
      <Bars title="All listings" rows={[['Approved', status('approved'), '#2f7d56'], ['Pending', status('pending'), '#d19a2e'], ['Rejected', status('rejected'), '#b4483f']]} />
      <div className="panel">
        <h3>Newest members</h3>
        <table>
          <thead><tr><th>Name</th><th>Role</th><th>Joined</th></tr></thead>
          <tbody>{data.recent.map(u => <tr key={u.id}><td>{u.name}</td><td>{u.role}</td><td>{day(u.created_at)}</td></tr>)}</tbody>
        </table>
      </div>
      <h3 className="subHead">Waiting for approval</h3>
    </div>
  );
}
