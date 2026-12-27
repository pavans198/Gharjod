import { API_URL } from './api.js';

const user = () => { try { return JSON.parse(localStorage.getItem('gharjod_user')); } catch { return null; } };
const call = async (path, method = 'GET', body) => {
  const res = await fetch(API_URL + '/featured' + path, {
    method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('gharjod_token') },
    body: body && JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Something went wrong');
  return data;
};
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || '', textContent: text || '' });

const loadCheckout = () => window.Razorpay ? Promise.resolve() : new Promise((done, fail) => {
  const script = el('script');
  script.src = 'https://checkout.razorpay.com/v1/checkout.js';
  script.onload = done;
  script.onerror = () => { script.remove(); fail(new Error('Could not load the payment page')); };
  document.head.appendChild(script);
});

async function pay(id, status) {
  const order = await call('/order', 'POST', { propertyId: id });
  await loadCheckout();
  new window.Razorpay({
    key: order.key, order_id: order.orderId, amount: order.amount, currency: 'INR',
    name: 'GharJod', description: 'Featured listing for 30 days',
    handler: async result => {
      try { status.textContent = (await call('/verify', 'POST', result)).message; setTimeout(() => location.reload(), 1500); }
      catch (error) { status.textContent = error.message; }
    }
  }).open();
}

async function open() {
  const box = el('div', 'overlay');
  const panel = el('div', 'formModal');
  const close = el('button', 'close', 'X');
  const status = el('p', 'formIntro', 'Loading...');
  close.onclick = () => box.remove();
  panel.append(close, el('h2', '', 'Featured listings'), el('p', 'formIntro', 'Featured properties appear first for 30 days.'), status);
  box.append(panel);
  document.body.append(box);
  try {
    const { rows, price, online } = await call('/mine');
    const admin = user()?.role === 'admin';
    status.textContent = rows.length ? (!admin && !online ? 'Online payment is coming soon. Contact the admin to feature a listing.' : '') : 'No approved listings yet.';
    for (const p of rows) {
      const active = new Date(p.featured_until) > new Date();
      const row = el('div', 'featuredRow');
      const info = el('div');
      info.append(el('b', '', p.title), el('small', '', p.location + (active ? ' - featured till ' + new Date(p.featured_until).toLocaleDateString('en-IN') : '')));
      row.append(info);
      const add = (label, action) => {
        const button = el('button', 'sellBtn', label);
        button.onclick = async () => {
          button.disabled = true;
          try { await action(); } catch (error) { status.textContent = error.message; }
          button.disabled = false;
        };
        row.append(button);
      };
      if (admin) {
        add('+30 days', async () => { await call('/' + p.id, 'PATCH', {}); location.reload(); });
        if (active) add('Remove', async () => { await call('/' + p.id, 'PATCH', { remove: true }); location.reload(); });
      } else if (online) add('Pay \u20b9' + price, () => pay(p.id, status));
      panel.append(row);
    }
  } catch (error) { status.textContent = error.message; }
}

const style = el('style', '', '.featuredBtn{position:fixed;left:20px;bottom:20px;z-index:8;padding:12px 18px;border-radius:999px;background:#b45309;color:#fff;font-weight:700;box-shadow:0 8px 24px #0004}.featuredRow{display:flex;gap:10px;align-items:center;padding:12px 0;border-top:1px solid #e4e8e6}.featuredRow div{display:grid;flex:1}.featuredRow small{color:#5d6b66}');
document.head.append(style);
const launcher = el('button', 'featuredBtn', '\u2605 Featured listings');
launcher.onclick = open;
const show = () => { launcher.hidden = !['agent', 'admin'].includes(user()?.role); };
document.body.append(launcher);
show();
setInterval(show, 1000);
