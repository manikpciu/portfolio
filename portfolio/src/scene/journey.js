// Turns scroll position into one continuous walk through the page.
//
// The page is a list of stations: the desk, then one per section. Scrolling sets a target
// (0 = desk, 1 = About, 2 = Skills...). The character moves towards it at a human pace, so a
// fast scroll still shows him walking. His legs follow the ground actually covered and he always
// faces the way he is going, so scrolling back up turns him round instead of walking backwards.

import { SCENE } from './desk.js';
import { CYCLE_LENGTH, FULL_HEIGHT } from './character.js';

// side: where he stands on wide screens. gaze: where he looks when nothing else holds his eye.
const STATIONS = [
  { side: 'right', gaze: [0, 0.55] },
  { id: 'about', side: 'left', act: 'cross', gaze: [0.42, 0] },
  { id: 'skills', side: 'right', act: 'phone', gaze: [-0.1, 0.85] },
  { id: 'projects', side: 'left', act: 'present', gaze: [0.7, 0.1] },
  { id: 'research', side: 'right', act: 'research', gaze: [0, 0.8] },
  { id: 'leadership', side: 'left', act: 'award', gaze: [0.3, -0.15] },
  { id: 'contact', side: 'right', act: 'wave', gaze: [-0.3, 0] },
];
const LAST = STATIONS.length - 1;

const DESK_X = 450;
const DESK_GROUND = 700;
const SLIDE = 280; // how far the quay slides past on each walk, on top of his own movement
const SLIDE_SMALL = 620; // small screens: he walks on the spot, the quay does all the moving

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (from, to, v) => {
  const t = clamp01((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};
// Write to the page only when the value really changed.
const written = new WeakMap();
const changed = (node, key, value) => {
  const last = written.get(node) || written.set(node, {}).get(node);
  if (last[key] === value) return false;
  last[key] = value;
  return true;
};
const attr = (node, name, value) => changed(node, name, value) && node.setAttribute(name, value);
const css = (node, name, value) => changed(node, name, value) && (node.style[name] = value);
const approach = (rate, dt) => 1 - Math.exp(-rate * dt);

// Leaving the desk takes longer: he shuts the laptop and stands up first.
const walkShare = (from, t) => (from === 0 ? clamp01((t - 0.34) / 0.52) : clamp01((t - 0.12) / 0.72));

export const createJourney = ({ stage, scene, copy, character, calm }) => {
  const { pose, render } = character;
  const get = (name) => stage.querySelector(`[data-${name}]`);
  const river = document.getElementById('port');
  const desk = get('desk');
  const figure = get('figure');
  const lid = get('lid');
  const deck = get('deck');
  const aura = get('aura-follow');
  const screen = get('screen-fade');
  const veils = { left: get('veil-right'), right: get('veil-left') }; // he stands left: dim the right
  const pans = [...stage.querySelectorAll('[data-pan]')];

  const stops = STATIONS.map((station) => ({
    ...station,
    section: station.id && document.getElementById(station.id),
    sheet: station.id && document.querySelector(`#${station.id} .act-sheet`),
    props: [...stage.querySelectorAll(`[data-prop="${station.id}"]`)],
    x: DESK_X,
    slide: 0,
    from: 0,
    to: 1,
  }));

  let small = false;
  let unit = 1; // screen pixels per drawing unit
  let view = { ground: DESK_GROUND, zoom: 1, walkGround: DESK_GROUND, walkZoom: 1 };
  let progress = 0;
  let world = 0;
  let direction = 0;
  let sinceMoved = 1;
  let visible = 1;

  const measure = () => {
    const vw = stage.clientWidth;
    const vh = stage.clientHeight;
    const box = scene.getBoundingClientRect();
    if (!box.width || !vh) return; // mid-resize or hidden; the observer calls again
    const base = stage.getBoundingClientRect();
    const scale = box.width / SCENE.width;
    const left = box.left - base.left;
    const top = box.top - base.top;
    small = matchMedia('(max-width: 860px)').matches;

    unit = scale;
    character.resize(unit);

    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const inner = Math.min(vw, 77.5 * rem); // same width as .act in sections.css
    const groundY = small ? vh * 0.46 : vh - 64;
    const headroom = small ? 78 : 104;
    // On small screens the first walk is lower and larger, then the view lifts for the text.
    const walkGroundY = small ? vh * 0.76 : groundY;
    const fit = (y) => Math.min(small ? 1.15 : 0.86, (y - headroom) / (FULL_HEIGHT * scale));
    view = {
      ground: (groundY - top) / scale,
      zoom: fit(groundY),
      walkGround: (walkGroundY - top) / scale,
      walkZoom: fit(walkGroundY),
    };

    stops.forEach((stop, i) => {
      if (!stop.section) return;
      const sheetBox = stop.sheet.getBoundingClientRect();
      stop.top = sheetBox.top + scrollY;
      stop.bottom = sheetBox.bottom + scrollY;
      const share = stop.side === 'left' ? 0.2 : 0.8;
      const standX = small ? vw / 2 : (vw - inner) / 2 + inner * share;
      stop.x = (standX - left) / scale;
      stop.slide = i % 2 ? (small ? SLIDE_SMALL : SLIDE) : 0;

      const sectionTop = stop.section.getBoundingClientRect().top + scrollY;
      if (i === 1) {
        stop.from = 0;
        stop.to = Math.max(1, sectionTop - (small ? 0 : vh * 0.12));
        return;
      }
      const previousEnd = stops[i - 1].bottom;
      stop.to = sectionTop - vh * (small ? 0.05 : 0.3);
      stop.from = Math.min(stop.to - 1, previousEnd - vh * (small ? 0.35 : 0.5));
    });
  };

  const target = () => {
    for (let i = LAST; i > 0; i--) {
      if (scrollY >= stops[i].from) return i - 1 + clamp01((scrollY - stops[i].from) / (stops[i].to - stops[i].from));
    }
    return 0;
  };

  const locate = () => {
    const from = Math.min(LAST - 1, Math.floor(progress));
    const along = walkShare(from, progress - from);
    const a = stops[from];
    const b = stops[from + 1];
    return { from, along, x: mix(a.x, b.x, along), slide: mix(a.slide, b.slide, along) };
  };
  const worldAt = ({ x, slide }) => x - slide;

  // Slide a whole layer. The browser does this on the graphics card, without redrawing.
  const move = (layer, x, y, size) =>
    css(layer, 'transform', `translate3d(${(x * unit).toFixed(1)}px,${(y * unit).toFixed(1)}px,0) scale(${size.toFixed(3)})`);

  const draw = () => {
    const spot = locate();
    const opening = Math.min(1, progress);
    const lidDown = ease(0, 0.1, opening);
    const camera = ease(0.15, 0.4, opening);
    const arrive = ease(0.5, 1, spot.from === 0 ? spot.along : 1);

    // Small screens show him higher up, so the river rises with the quay.
    css(river, 'transform', small ? `translateY(${(camera * arrive * -26.5).toFixed(2)}%)` : '');

    const zoom = mix(1, mix(view.walkZoom, view.zoom, arrive), camera);
    const ground = mix(DESK_GROUND, mix(view.walkGround, view.ground, arrive), camera);

    pose.sit = 1 - ease(0.08, 0.26, opening);
    stops.forEach((stop, i) => {
      const near = Math.abs(progress - i);
      const here = 1 - ease(0.02, 0.13, near);
      if (stop.act) pose.act[stop.act] = here * (1 - pose.walk);
      const seen = 1 - ease(0.3, 0.55, near);
      stop.props.forEach((prop) => {
        css(prop, 'visibility', seen > 0 ? 'visible' : 'hidden');
        if (seen <= 0) return;
        css(prop, 'opacity', seen.toFixed(2));
        move(prop, stop.x - stop.slide + spot.slide, ground, zoom);
      });
    });
    const dim = (side) =>
      Math.max(...stops.map((stop, i) => (stop.id && stop.side === side ? 1 - ease(0.05, 0.5, Math.abs(progress - i)) : 0)));
    for (const side of ['left', 'right']) {
      const amount = 0.88 * dim(side);
      css(veils[side], 'visibility', amount > 0 ? 'visible' : 'hidden');
      css(veils[side], 'opacity', amount.toFixed(2));
    }

    move(figure, spot.x, ground, zoom);
    move(aura, spot.x, ground - DESK_GROUND + 370, 1);
    move(deck, DESK_X + spot.slide, ground, zoom);
    pans.forEach((node) =>
      attr(node, 'transform', `translate(${(spot.slide * Number(node.dataset.pan)).toFixed(1)} 0)`)
    );

    // The view rises over the desk, so the desk drops out of the bottom of the frame.
    css(desk, 'visibility', camera >= 1 ? 'hidden' : 'visible');
    if (camera < 1) {
      const size = mix(1, 1.14, camera);
      move(desk, DESK_X * (1 - size), DESK_GROUND + camera * 620 - DESK_GROUND * size, size);
      attr(lid, 'transform', `translate(0 620) scale(1 ${mix(1, 0.05, lidDown).toFixed(3)}) translate(0 -620)`);
    }
    attr(screen, 'opacity', (1 - lidDown).toFixed(2));
    render();
    return { spot, zoom };
  };

  // Text fades out ahead of him and in once he has passed, so he never walks through it.
  const fadeText = () => {
    const vh = stage.clientHeight;
    css(copy, 'opacity', (1 - clamp01(scrollY / (vh * 0.42))).toFixed(2));
    css(copy, 'visibility', scrollY > vh * 0.42 ? 'hidden' : 'visible');
    stops.forEach(({ sheet, top, bottom }, i) => {
      if (!sheet) return;
      if (calm || small) {
        css(sheet, 'opacity', '');
        return;
      }
      const arriving = clamp01((0.5 - (top - scrollY) / vh) / 0.3);
      const leaving = i === LAST ? 1 : clamp01(((bottom - scrollY) / vh - 0.4) / 0.2);
      const passed = clamp01((0.62 - Math.abs(progress - i)) / 0.2); // he is out of the way
      css(sheet, 'opacity', Math.min(arriving, leaving, passed).toFixed(2));
    });
  };

  // Small screens: the text slides up over him, so he fades before his head shows behind it.
  const covered = () => {
    if (!small) return 0;
    const vh = stage.clientHeight;
    return Math.max(
      ...stops.map(({ sheet, top, bottom }) =>
        sheet
          ? Math.min(clamp01((0.44 - (top - scrollY) / vh) / 0.2), clamp01(((bottom - scrollY) / vh - 0.1) / 0.2))
          : 0
      )
    );
  };

  const update = (time, deltaMs) => {
    const dt = Math.min(deltaMs, 50) / 1000;
    fadeText();
    const goal = target();

    if (calm) {
      // Reduced motion: no walking, just the right pose for each section.
      progress = Math.round(goal);
      draw();
      return;
    }

    // Jumping several sections (a menu click): fade out, reappear one step away, walk the rest.
    const far = Math.abs(goal - progress) > 1.15;
    visible += ((far ? 0 : 1) - visible) * approach(far ? 16 : 9, dt);
    if (far && visible < 0.08) {
      progress = goal - Math.sign(goal - progress) * 0.4;
      world = worldAt(locate());
    }
    const shown = visible * (1 - covered());
    css(figure, 'opacity', shown > 0.99 ? '' : shown.toFixed(2));

    const gap = goal - progress;
    const limit = (progress < 1 ? 0.55 : 0.75) * dt;
    const step = Math.max(-limit, Math.min(limit, gap * approach(7, dt)));
    progress = Math.abs(gap) < 0.0004 ? goal : progress + step;

    const { spot, zoom } = draw();
    const now = worldAt(spot);
    const moved = now - world;
    world = now;

    // A mouse wheel scrolls in bursts; wait a moment before treating a pause as a stop.
    if (Math.abs(moved) > 0.25) {
      direction = Math.sign(moved);
      sinceMoved = 0;
    } else {
      sinceMoved += dt;
    }
    const walking = sinceMoved < 0.22;
    pose.walk += ((walking ? 1 : 0) - pose.walk) * approach(walking ? 12 : 7, dt);
    if (pose.walk < 0.002) pose.walk = 0;
    pose.facing += ((walking ? direction : 0) - pose.facing) * approach(9, dt);
    pose.phase += (Math.abs(moved) / (CYCLE_LENGTH * zoom)) * Math.PI * 2;
  };

  const headOnScreen = () => {
    const box = character.head.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  };

  // Where he looks when left alone. Small screens put the text below him, not beside him.
  const restingGaze = () => {
    const [x, y] = stops[Math.round(progress)].gaze;
    return small ? [x * 0.4, Math.max(y, 0.35)] : [x, y];
  };

  const settle = () => {
    measure();
    world = worldAt(locate());
    fadeText();
    draw();
  };
  measure();
  progress = calm ? Math.round(target()) : target();
  settle();
  const observer = new ResizeObserver(settle);
  observer.observe(stage);
  observer.observe(document.querySelector('.journey')); // fonts and images change section heights

  const deskVisible = () => desk.style.visibility !== 'hidden';

  return { update, headOnScreen, restingGaze, deskVisible };
};
