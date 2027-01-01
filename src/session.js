const realFetch = window.fetch.bind(window);
let leaving = false;
window.fetch = async (url, options) => {
  const res = await realFetch(url, options);
  if (res.status === 401 && options?.headers?.Authorization && !leaving) {
    leaving = true;
    localStorage.removeItem('gharjod_token');
    localStorage.removeItem('gharjod_user');
    alert('Your session has ended. Please log in again.');
    location.reload();
  }
  return res;
};

// clear an expired login when the page opens
try {
  const token = localStorage.getItem('gharjod_token');
  const expired = !token || JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000 < Date.now();
  if (expired) { localStorage.removeItem('gharjod_token'); localStorage.removeItem('gharjod_user'); }
} catch {
  try { localStorage.removeItem('gharjod_token'); localStorage.removeItem('gharjod_user'); } catch { /* storage blocked */ }
}
