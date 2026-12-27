document.addEventListener('submit', e => { if (e.target.matches('.searchBox')) document.getElementById('listings').scrollIntoView({ behavior: 'smooth' }); });
