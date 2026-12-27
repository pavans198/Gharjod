import { API_URL } from './api.js';

const style = document.createElement('style');
style.textContent = '.linkBtn{background:none;padding:0;color:#0f5c45;font-weight:600;font-size:13px;justify-self:start;align-self:flex-start}';
document.head.appendChild(style);

function dialog({ title, intro, label, type, button, path, body }) {
  const box = document.createElement('div');
  box.className = 'overlay';
  box.innerHTML = '<div class="formModal authModal" role="dialog" aria-modal="true">' +
    '<button type="button" class="close" aria-label="Close">X</button><h2></h2><p class="formIntro"></p>' +
    '<form class="listingForm"><label><span></span><input required></label><p class="formIntro" role="status"></p>' +
    '<button class="sellBtn submitBtn" type="submit"></button></form></div>';
  const $ = s => box.querySelector(s);
  const input = $('input'), status = $('[role=status]'), send = $('[type=submit]');
  $('h2').textContent = title;
  $('p').textContent = intro;
  $('label span').textContent = label;
  input.type = type;
  if (type === 'password') input.minLength = 8;
  send.textContent = button;
  $('.close').onclick = () => box.remove();
  $('form').onsubmit = async e => {
    e.preventDefault();
    send.disabled = true;
    status.textContent = 'Please wait...';
    try {
      const res = await fetch(API_URL + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body(input.value)) });
      const data = await res.json();
      status.textContent = data.message || 'Something went wrong';
      send.disabled = res.ok;
    } catch {
      status.textContent = 'Could not reach the server';
      send.disabled = false;
    }
  };
  document.body.appendChild(box);
  input.focus();
}

window.addEventListener('gj-forgot', () => dialog({
  title: 'Forgot password', intro: 'Enter your email and we will send a reset link.',
  label: 'Email', type: 'email', button: 'Send reset link', path: '/auth/forgot', body: email => ({ email })
}));

const token = new URLSearchParams(location.search).get('reset');
if (token) {
  history.replaceState(null, '', location.pathname);
  dialog({
    title: 'Set a new password', intro: 'Use 8 or more characters with letters and numbers.',
    label: 'New password', type: 'password', button: 'Change password', path: '/auth/reset', body: password => ({ token, password })
  });
}
