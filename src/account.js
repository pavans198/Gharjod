import { API_URL } from './api.js';
import './account.css';

// light and dark mode
const KEY = 'gharjod_theme';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const isDark = () => document.documentElement.classList.contains('dark');
export function setDark(on) {
  document.documentElement.classList.toggle('dark', on);
  try { localStorage.setItem(KEY, on ? 'dark' : 'light'); } catch { /* storage blocked */ }
  button.textContent = on ? '\u2600' : '\u263E';
  button.setAttribute('aria-label', on ? 'Use light mode' : 'Use dark mode');
}
const button = document.createElement('button');
button.type = 'button';
button.className = 'themeBtn';
button.onclick = () => setDark(!isDark());
document.body.appendChild(button);
setDark(read() ? read() === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches);

// clears the secure login cookie
window.gjLogout = () => { fetch(API_URL + '/account/logout', { method: 'POST', keepalive: true }).catch(() => {}); };
