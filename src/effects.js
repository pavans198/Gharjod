
const css = document.createElement('style');
css.textContent = [
  'body::before{content:"";position:fixed;inset:-20%;z-index:-1;pointer-events:none;background:radial-gradient(circle at 20% 25%,#bfe3cd 0,transparent 28%),radial-gradient(circle at 80% 20%,#f9e2b0 0,transparent 26%),radial-gradient(circle at 70% 80%,#c9dcf0 0,transparent 28%),radial-gradient(#163b3022 1px,transparent 1.5px);background-size:auto,auto,auto,22px 22px;animation:drift 18s ease-in-out infinite alternate}',
  '@keyframes drift{to{transform:translate(4%,3%) scale(1.06)}}',
  '[data-reveal]{opacity:0;translate:0 40px}',
  '[data-reveal]{transition:opacity .6s,translate .6s,transform .25s,box-shadow .35s}',
  '[data-reveal="in"]{opacity:1;translate:0 0}',
  '.topBtn{position:fixed;right:20px;bottom:20px;z-index:8;width:50px;height:50px;border-radius:50%;background:#163b30;color:#f6d58e;font-size:22px;box-shadow:0 12px 25px #0005;opacity:0;pointer-events:none;transition:opacity .3s}',
  '.topBtn.show{opacity:1;pointer-events:auto}',
  '.scrollBar{position:fixed;left:0;top:0;height:4px;z-index:9;background:linear-gradient(90deg,#e8a94c,#f6d58e)}'
].join('');
document.head.appendChild(css);

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// cards appear while scrolling
const seen = new IntersectionObserver(list => list.forEach(e => {
  if (e.isIntersecting) { e.target.dataset.reveal = 'in'; seen.unobserve(e.target); }
}), { threshold: 0.1 });
const watch = () => document.querySelectorAll('.propertyCard,.sectionHead,.cta').forEach(el => {
  if (!calm && !el.dataset.reveal) { el.dataset.reveal = 'wait'; seen.observe(el); }
});
new MutationObserver(watch).observe(document.getElementById('root'), { childList: true, subtree: true });
watch();

// cards tilt with the mouse
document.addEventListener('pointermove', e => {
  if (calm || e.pointerType !== 'mouse') return;
  const card = e.target.closest('.propertyCard');
  if (!card) return;
  const r = card.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5;
  const y = (e.clientY - r.top) / r.height - 0.5;
  card.style.transform = 'translateY(-8px) rotateX(' + (-y * 8) + 'deg) rotateY(' + (x * 8) + 'deg)';
});
document.addEventListener('pointerout', e => {
  const card = e.target.closest('.propertyCard');
  if (card && !card.contains(e.relatedTarget)) card.style.transform = '';
});

// Search button jumps to the results
document.addEventListener('submit', e => {
  if (e.target.matches('.searchBox')) document.getElementById('listings').scrollIntoView({ behavior: 'smooth' });
});

// progress bar and back-to-top button
const bar = document.createElement('div');
bar.className = 'scrollBar';
const top = document.createElement('button');
top.className = 'topBtn';
top.textContent = '\u2191';
top.setAttribute('aria-label', 'Back to top');
top.onclick = () => scrollTo({ top: 0, behavior: 'smooth' });
document.body.append(bar, top);
addEventListener('scroll', () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  bar.style.width = (max > 0 ? scrollY / max * 100 : 0) + '%';
  top.classList.toggle('show', scrollY > 500);
}, { passive: true });
