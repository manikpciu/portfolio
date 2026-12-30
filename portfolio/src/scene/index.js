import gsap from 'gsap';
import './scene.css';
import './sections.css';
import { riverMarkup } from './river.js';
import { deskMarkup } from './desk.js';
import { createCharacter } from './character.js';
import { createJourney } from './journey.js';

const startClock = (node) => {
  const format = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Dhaka',
  });
  const tick = () => {
    node.textContent = format.format(new Date());
    setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
  };
  tick();
};

export const initScene = () => {
  const stage = document.querySelector('.stage');
  const port = document.getElementById('port');
  const scene = document.getElementById('scene');
  if (!stage || !port || !scene) return;

  port.innerHTML = riverMarkup();
  scene.innerHTML = deskMarkup();

  const find = (selector) => stage.querySelector(selector);
  const findAll = (selector) => stage.querySelectorAll(selector);

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const character = createCharacter(find('[data-character]'));
  const { pose, root } = character;
  startClock(find('[data-time]'));

  const journey = createJourney({
    stage,
    scene,
    copy: document.querySelector('.hero-copy'),
    character,
    calm,
  });

  if (calm) {
    const step = () => {
      [pose.gaze.x, pose.gaze.y] = journey.restingGaze();
      journey.update(0, 16);
    };
    addEventListener('scroll', step, { passive: true });
    step();
    return;
  }

  // ── Loops that run only while the scene is on screen ──
  const loops = gsap.timeline({ paused: true });
  const deskLoops = gsap.timeline({ paused: true }); // these also stop once the desk is out of view
  const loop = (target, vars, timeline = loops) =>
    timeline.add(gsap.to(target, { repeat: -1, yoyo: true, ease: 'sine.inOut', ...vars }), 0);

  loop(pose, { breathe: 1, duration: 2.4 });
  loop(pose, { waving: 1, duration: 0.34 });
  loop(pose, { present: 1, duration: 1.5 });
  loop(pose, { cheer: 1, duration: 0.9, repeatDelay: 0.25 });
  loop(pose, { scribble: 1, duration: 1.1, ease: 'none' });
  // One flick: finger and page go up together, then the finger lifts and comes back down.
  loops.add(
    gsap
      .timeline({ repeat: -1, repeatDelay: 0.7 })
      .to(pose, { lift: 0, duration: 0.14 })
      .to(pose, { swipe: 1, feed: 1, duration: 0.55, ease: 'power2.inOut' })
      .to(pose, { lift: 1, duration: 0.16 })
      .to(pose, { swipe: 0, duration: 0.45, ease: 'sine.inOut' }),
    0
  );
  // Research: write for a while, look up and think, then write again.
  loops.add(
    gsap
      .timeline({ repeat: -1 })
      .to(pose, { think: 1, duration: 0.7, ease: 'sine.inOut' }, 2.6)
      .to(pose, { think: 0, duration: 0.6, ease: 'sine.inOut' }, 6.4),
    0
  );
  loop(pose.typing, { left: 1, duration: 0.17, repeatDelay: 0.06 }, deskLoops);
  loop(pose.typing, { right: 1, duration: 0.21, repeatDelay: 0.04 }, deskLoops);

  const blink = () => {
    gsap.to(pose.lids, { open: 0.08, duration: 0.07, yoyo: true, repeat: 1, ease: 'power1.in' });
    blinkCall = gsap.delayedCall(gsap.utils.random(2.2, 5.5), blink);
  };
  let blinkCall = gsap.delayedCall(2.4, blink);

  // ── Eyes follow the pointer, then return to what he was doing ──
  const lookX = gsap.quickTo(pose.gaze, 'x', { duration: 0.55, ease: 'power3' });
  const lookY = gsap.quickTo(pose.gaze, 'y', { duration: 0.55, ease: 'power3' });
  const layers = [...findAll('[data-depth]')].map((node) => ({
    depth: Number(node.dataset.depth),
    move: gsap.quickTo(node, 'x', { duration: 1.2, ease: 'power3' }),
  }));
  const clamp = gsap.utils.clamp(-1, 1);

  const settle = () => {
    const [x, y] = journey.restingGaze();
    lookX(x);
    lookY(y);
  };
  const glance = () => {
    lookX(gsap.utils.random(-0.4, 0.2));
    lookY(-0.1);
    rest.restart(true);
    idle.restart(true);
  };
  const idle = gsap.delayedCall(6, glance);
  const rest = gsap.delayedCall(1.8, settle);

  addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch' || !running) return;
    const eye = journey.headOnScreen();
    lookX(clamp((event.clientX - eye.x) / (innerWidth * 0.36)));
    lookY(clamp((event.clientY - eye.y) / (innerHeight * 0.4)));
    const drift = event.clientX / innerWidth - 0.5;
    layers.forEach(({ depth, move }) => move(-drift * depth * 2));
    rest.restart(true);
    idle.restart(true);
  });
  addEventListener('scroll', () => running && rest.restart(true), { passive: true });

  // ── Opening: the lamp flickers on, then the character glows (the name is done in CSS) ──
  const intro = gsap.timeline({ defaults: { ease: 'power2.out' } });
  intro
    .fromTo(
      '[data-lamp-light], [data-bulb]',
      { opacity: 0 },
      { keyframes: { opacity: [0, 0.9, 0.15, 1] }, duration: 0.5, ease: 'none' },
      0
    )
    .fromTo(root, { opacity: 0.12 }, { opacity: 1, duration: 0.7 }, 0.2)
    .fromTo('[data-aura]', { opacity: 0 }, { opacity: 1, duration: 0.9 }, 0.2);
  if (document.hidden || scrollY > innerHeight * 0.4) intro.progress(1);

  // ── Stop all work once the scene has scrolled away ──
  let running = false;
  const tick = (time, delta) => {
    journey.update(time, delta);
    deskLoops.paused(!journey.deskVisible());
  };
  const setRunning = (on) => {
    if (on === running) return;
    running = on;
    if (on) gsap.ticker.add(tick);
    else gsap.ticker.remove(tick);
    if (!on) deskLoops.pause();
    [loops, idle, rest, blinkCall].forEach((item) => (on ? item.resume() : item.pause()));
  };
  new IntersectionObserver(([entry]) => setRunning(entry.isIntersecting)).observe(stage);
};
