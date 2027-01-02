import React, { useState } from 'react';
import { Phone, MessageCircle } from 'lucide-react';
import { API_URL } from './api.js';

export async function getPhone(id) {
  const res = await fetch(API_URL + '/properties/' + id + '/phone', { headers: { Authorization: 'Bearer ' + (localStorage.getItem('gharjod_token') || '') } });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw new Error('Please log in to see the number');
  if (!res.ok) throw new Error(data.message || 'Could not load the number');
  return data.phone;
}

export function ContactButtons({ property }) {
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  if (!phone) {
    const show = () => { setError(''); getPhone(property.id).then(setPhone).catch(e => setError(e.message)); };
    return (
      <div className="quickContact">
        <a href="#" role="button" onClick={e => { e.preventDefault(); show(); }}><Phone size={15}/> Show number</a>
        {error && <small>{error}</small>}
      </div>
    );
  }
  let wa = phone.replace(/\D/g, '').replace(/^0+/, '');
  if (wa.length === 10) wa = '91' + wa;
  const text = encodeURIComponent('Hello, I am interested in ' + property.title + ' at ' + property.location + '.');
  return (
    <div className="quickContact">
      <a href={'tel:' + phone}><Phone size={15}/> {phone}</a>
      <a className="wa" target="_blank" rel="noopener noreferrer" href={'https://wa.me/' + wa + '?text=' + text}><MessageCircle size={15}/> WhatsApp</a>
    </div>
  );
}
