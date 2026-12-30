import { initScene } from './scene/index.js';

// ── NAVBAR ──
const navbar = document.getElementById('navbar');
const onScroll = () => navbar.classList.toggle('scrolled', window.scrollY > 40);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

const hamburger = document.getElementById('hamburger');
const navLinks = document.getElementById('navLinks');
const setMenu = (open) => {
  navLinks.classList.toggle('is-open', open);
  hamburger.setAttribute('aria-expanded', String(open));
};
hamburger.addEventListener('click', () => setMenu(!navLinks.classList.contains('is-open')));
navLinks.addEventListener('click', (event) => event.target.closest('a') && setMenu(false));

// Mark the section currently in the middle of the screen.
const links = new Map([...navLinks.querySelectorAll('a')].map((a) => [a.getAttribute('href').slice(1), a]));
const current = new IntersectionObserver(
  (entries) => {
    entries.forEach(({ target, isIntersecting }) => links.get(target.id)?.classList.toggle('is-current', isIntersecting));
  },
  { rootMargin: '-50% 0px -50% 0px' }
);
document.querySelectorAll('.act').forEach((section) => current.observe(section));

// ── DARK / LIGHT ──
if (localStorage.getItem('theme') === 'light') document.body.classList.add('light');
document.getElementById('themeToggle').addEventListener('click', () => {
  const isLight = document.body.classList.toggle('light');
  localStorage.setItem('theme', isLight ? 'light' : 'dark');
});

// ── CONTACT FORM (Formspree) ──
const form = document.getElementById('contactForm');
const status = document.getElementById('contactStatus');
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = 'Sending';
  status.textContent = '';
  status.className = '';
  try {
    const response = await fetch(form.action, {
      method: 'POST',
      body: new FormData(form),
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`Formspree answered ${response.status}`);
    form.reset();
    status.textContent = 'Message sent. I will reply by email.';
    status.className = 'is-sent';
  } catch {
    status.textContent = 'Your message was not sent. Please try again, or email me directly.';
    status.className = 'is-failed';
  } finally {
    button.disabled = false;
    button.textContent = 'Send message';
  }
});

initScene();
