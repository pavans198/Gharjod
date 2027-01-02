import React, { useEffect, useRef, useState } from 'react';
import { API_URL } from './api.js';
import { isDark } from './account.js';

let script;
const load = () => (script ||= new Promise((resolve, reject) => {
  const tag = document.createElement('script');
  tag.src = 'https://accounts.google.com/gsi/client';
  tag.async = true;
  tag.onload = resolve;
  tag.onerror = () => { script = null; tag.remove(); reject(new Error('blocked')); };
  document.head.appendChild(tag);
}));

// Google draws its own official button. Nothing shows until a client ID is set on the server.
export default function GoogleButton({ onCredential, onMessage }) {
  const box = useRef(null);
  const latest = useRef({});
  latest.current = { onCredential, onMessage };
  const [clientId, setClientId] = useState(null);

  useEffect(() => { fetch(API_URL + '/account/config').then(r => r.json()).then(d => setClientId(d.googleClientId)).catch(() => {}); }, []);
  useEffect(() => {
    if (!clientId) return;
    let waiting;
    const back = () => { waiting = setTimeout(() => latest.current.onMessage('Google sign-in was not completed. Try again.'), 1500); };
    load().then(() => {
      if (!box.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: ({ credential }) => {
          clearTimeout(waiting);
          window.removeEventListener('focus', back);
          if (credential) latest.current.onCredential(credential);
          else latest.current.onMessage('Google sign-in failed. Try again.');
        }
      });
      window.google.accounts.id.renderButton(box.current, {
        theme: isDark() ? 'filled_black' : 'outline', size: 'large', text: 'continue_with', shape: 'pill',
        width: Math.min(360, box.current.offsetWidth || 360),
        click_listener: () => { latest.current.onMessage(''); window.addEventListener('focus', back, { once: true }); }
      });
    }).catch(() => latest.current.onMessage('Could not load Google sign-in. Check your internet or ad blocker.'));
    return () => { clearTimeout(waiting); window.removeEventListener('focus', back); };
  }, [clientId]);

  if (!clientId) return null;
  return (
    <div className="googleArea">
      <div ref={box} className="googleBtn" />
      <div className="or"><span>or use email</span></div>
    </div>
  );
}
