import './upgrade.css';

const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const card = '<h3>Your next home in Pune</h3><ul><li>Buy or rent</li><li>Contact agents directly</li><li>Free to list right now</li></ul><button type="button">Browse homes</button>';

// night at the top of the page, day as you scroll down
const sky = () => {
  const hero = document.querySelector('.hero');
  if (hero) hero.style.setProperty('--day', calm ? 0.6 : Math.min(1, window.scrollY / (hero.offsetHeight * 0.6)).toFixed(3));
};

// glass card that leans towards the mouse
function build(hero) {
  const glass = document.createElement('aside');
  glass.className = 'gjGlass';
  glass.innerHTML = card;
  glass.querySelector('button').onclick = () => document.getElementById('listings')?.scrollIntoView({ behavior: 'smooth' });
  hero.appendChild(glass);
  if (calm) return;
  hero.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const box = hero.getBoundingClientRect();
    glass.style.setProperty('--ry', (((e.clientX - box.left) / box.width - 0.5) * 16).toFixed(2) + 'deg');
    glass.style.setProperty('--rx', ((0.5 - (e.clientY - box.top) / box.height) * 12).toFixed(2) + 'deg');
  });
  hero.addEventListener('pointerleave', () => { glass.style.setProperty('--rx', '0deg'); glass.style.setProperty('--ry', '0deg'); });
}

const start = () => {
  const hero = document.querySelector('.hero');
  if (!hero || hero.querySelector('.gjGlass')) return;
  build(hero);
  sky();
};
new MutationObserver(start).observe(document.getElementById('root'), { childList: true, subtree: true });
window.addEventListener('scroll', sky, { passive: true });

// green tick on the button after an enquiry is sent
let last;
document.addEventListener('submit', e => { last = e.submitter; }, true);
window.addEventListener('gj-enquiry', () => {
  const button = last;
  if (!button) return;
  button.classList.add('gjDone');
  setTimeout(() => button.classList.remove('gjDone'), 2500);
});
