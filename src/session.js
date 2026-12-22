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
