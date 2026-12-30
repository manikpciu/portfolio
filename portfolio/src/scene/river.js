// The Karnaphuli river at Chattogram: hills, the city, the Shah Amanat Bridge and sampans.
// Returns an SVG string. Colours come from the .p-* classes in scene.css, so night and day
// share one drawing.

const HORIZON = 590;

// Small seeded generator: the scene looks random but is identical on every load.
const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const n = (v) => v.toFixed(1);

const stars = () => {
  const rand = seeded(2027);
  let out = '';
  for (let i = 0; i < 70; i++) {
    const y = 20 + rand() * rand() * 420;
    out += `<circle cx="${n(rand() * 1600)}" cy="${n(y)}" r="${n(0.7 + rand() * 1.1)}" opacity="${n(0.3 + rand() * 0.6)}" />`;
  }
  return out;
};

const city = () => {
  const rand = seeded(88);
  let blocks = '';
  let windows = '';
  for (let x = -180; x < 1780; x += 0) {
    const width = 16 + rand() * 26;
    // Low near the middle of the river, taller towards both banks.
    const height = 10 + rand() * (14 + 46 * Math.min(1, Math.abs(x - 760) / 620));
    blocks += `M${n(x)} ${HORIZON}V${n(HORIZON - height)}h${n(width)}V${HORIZON}Z`;
    for (let wx = x + 5; wx < x + width - 4; wx += 6) {
      for (let wy = HORIZON - height + 6; wy < HORIZON - 5; wy += 8) {
        if (rand() > 0.62) windows += `M${n(wx)} ${n(wy)}h2.4v3h-2.4Z`;
      }
    }
    x += width + rand() * 7;
  }
  return `<path class="p-city" d="${blocks}" /><path class="p-light" d="${windows}" />`;
};

const hillLights = () => {
  const rand = seeded(311);
  let out = '';
  for (let i = 0; i < 46; i++) out += `M${n(-120 + rand() * 1840)} ${n(528 + rand() * 40)}h2.2v2.2h-2.2Z`;
  return `<path class="p-light" opacity=".7" d="${out}" />`;
};

// The deck is a very shallow arc of a circle, so cars can cross it by rotating about its centre.
const RADIUS = 19000;
const MIDDLE = 805;
const CENTRE = 494 + RADIUS;
const deckY = (x) => CENTRE - Math.sqrt(RADIUS * RADIUS - (x - MIDDLE) * (x - MIDDLE));

const PYLONS = [65, 435, 805, 1175, 1545];
const bridge = () => {
  let cables = '';
  let pylons = '';
  let girder = '';
  let lamps = '';
  for (const x of PYLONS) {
    const top = deckY(x) - 118;
    for (let i = 0; i < 9; i++) {
      for (const side of [-1, 1]) {
        const reach = x + side * (30 + i * 16.5);
        cables += `M${x} ${n(top + 52 - i * 5.6)}L${n(reach)} ${n(deckY(reach))}`;
      }
    }
    const y = deckY(x);
    pylons += `M${x - 5} ${n(y)}L${x - 3} ${n(top)}H${x + 3}L${x + 5} ${n(y)}Z`;
    pylons += `M${x - 11} ${n(y + 8)}H${x + 11}L${x + 8} ${HORIZON + 8}H${x - 8}Z`;
    girder += `M${x - 74} ${n(y + 7)}Q${x - 20} ${n(y + 10)} ${x - 12} ${n(y + 24)}H${x + 12}Q${x + 20} ${n(y + 10)} ${x + 74} ${n(y + 7)}Z`;
    lamps += `<circle class="p-beacon" cx="${x}" cy="${n(top - 4)}" r="3" />`;
  }
  let road = '';
  let posts = '';
  let dots = '';
  for (let x = -230; x <= 1840; x += 23) {
    road += `${road ? 'L' : 'M'}${x} ${n(deckY(x))}`;
    posts += `M${x} ${n(deckY(x))}v-11`;
    dots += `<circle cx="${x}" cy="${n(deckY(x) - 12)}" r="2.1" />`;
  }
  const car = (cls, light) => `<g class="p-car ${cls}">
    <rect class="p-car-body" x="${MIDDLE - 9}" y="485" width="17" height="6" rx="2" />
    <circle class="${light}" cx="${MIDDLE + (cls.includes('west') ? -10 : 9)}" cy="488.500" r="2.2" />
  </g>`;
  return `
    <path class="p-cable" d="${cables}" />
    <path class="p-pylon" d="${pylons}${girder}" />
    <path class="p-post" d="${posts}" />
    <path class="p-road" d="${road}" />
    <path class="p-road-light" d="${road}" />
    <g class="p-light">${dots}</g>
    ${lamps}
    ${car('p-car-1', 'p-headlight')}${car('p-car-2 west', 'p-headlight')}${car('p-car-3', 'p-headlight')}`;
};

// Long streaks under the bridge lamps, and the moon's path on the water.
const reflections = () => {
  const rand = seeded(1234);
  const groups = ['', ''];
  for (let i = 0; i < 44; i++) {
    const x = 6 + i * 37 + rand() * 16;
    groups[i % 2] += `<rect fill="url(#pReflect)" x="${n(x)}" y="${HORIZON + 5}" width="${n(1.8 + rand() * 3)}" height="${n(40 + rand() * 110)}" rx="1.5" />`;
  }
  const moon = ['', ''];
  for (let i = 0; i < 17; i++) {
    const half = 7 + i * 2.6 + rand() * 16;
    moon[i % 2] += `<rect x="${n(MOON.x - half + (rand() - 0.5) * 22)}" y="${n(HORIZON + 7 + i * 12)}" width="${n(half * 2)}" height="${n(1.8 + i * 0.13)}" rx="1.5" />`;
  }
  return `${groups.map((rects) => `<g class="p-shimmer">${rects}</g>`).join('')}
    <g class="p-moonpath"><g class="p-glitter">${moon[0]}</g><g class="p-glitter p-glitter-2">${moon[1]}</g></g>`;
};
const MOON = { x: 862, y: 176 };

// The Chattogram sampan: a crescent hull whose stern rises into two horns.
const sampan = (x, y, scale, cls) => `
  <g transform="translate(${x} ${y}) scale(${scale})"><g class="p-boat ${cls}">
    <path class="p-lantern-glow" d="M-46 26H-30L-24 78H-52Z" />
    <path class="p-man" d="M50 -32V2M50 -24L66 -14M50 -20L64 -8" />
    <circle class="p-man-head" cx="50" cy="-40" r="6" />
    <path class="p-oar" d="M58 -26L112 40" />
    <path class="p-hood" d="M-32 8C-34 -28 30 -28 28 8Z" />
    <path class="p-hood-rib" d="M-18 6C-20 -18 -14 -20 -12 -20M-2 6V-20M14 6C16 -18 10 -20 8 -20" />
    <path class="p-hull" d="M-92 -16C-68 2 -30 8 14 7C54 6 74 -10 82 -50L90 -20L98 -52C100 -8 78 24 34 28H-24C-60 26 -84 8 -92 -16Z" />
    <path class="p-lantern-pole" d="M-38 6V-14" />
    <circle class="p-lantern" cx="-38" cy="-16" r="4.500" />
  </g></g>`;

export const riverMarkup = () => `
<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="pWater" x1="0" y1="0" x2="0" y2="1">
      <stop class="p-water-top" offset="0" /><stop class="p-water-low" offset="1" />
    </linearGradient>
    <linearGradient id="pReflect" x1="0" y1="0" x2="0" y2="1">
      <stop class="p-glint" offset="0" stop-opacity=".6" /><stop class="p-glint" offset="1" stop-opacity="0" />
    </linearGradient>
    <radialGradient id="pGlow">
      <stop class="p-skyglow" offset="0" stop-opacity=".55" /><stop class="p-skyglow" offset="1" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="pCityGlow">
      <stop class="p-glint" offset="0" stop-opacity=".2" /><stop class="p-glint" offset="1" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="pMoonGlow">
      <stop class="p-moonstop" offset=".18" stop-opacity=".26" /><stop class="p-moonstop" offset=".45" stop-opacity=".09" /><stop class="p-moonstop" offset="1" stop-opacity="0" />
    </radialGradient>
  </defs>

  <g class="p-stars">${stars()}</g>
  <ellipse cx="1000" cy="${HORIZON}" rx="980" ry="330" fill="url(#pGlow)" />
  <ellipse cx="1180" cy="${HORIZON}" rx="760" ry="130" fill="url(#pCityGlow)" />
  <g class="p-moon-place">
    <circle cx="${MOON.x}" cy="${MOON.y}" r="250" fill="url(#pMoonGlow)" />
    <circle class="p-moon" cx="${MOON.x}" cy="${MOON.y}" r="42" />
    <path class="p-moon-mark" d="M${MOON.x - 20} ${MOON.y - 14}a9 8 0 1 0 18 2a9 8 0 1 0 -18 -2M${MOON.x + 6} ${MOON.y + 10}a11 9 0 1 0 22 0a11 9 0 1 0 -22 0M${MOON.x - 16} ${MOON.y + 18}a5 5 0 1 0 10 0a5 5 0 1 0 -10 0" />
  </g>

  <g data-pan="0.06"><g data-depth="6">
    <path class="p-hill p-hill-back" d="M-260 ${HORIZON}V486C-150 452 -60 440 40 462C130 412 250 398 352 440C450 470 520 462 610 480C720 498 800 492 900 474C1010 424 1130 404 1236 440C1330 402 1440 396 1530 436C1630 420 1740 440 1860 470V${HORIZON}Z" />
    <path class="p-hill" d="M-260 ${HORIZON}V530C-140 500 -20 494 90 516C200 486 320 492 430 526C560 548 700 552 830 544C940 512 1060 492 1180 516C1290 484 1420 486 1520 518C1640 498 1760 510 1860 528V${HORIZON}Z" />
    ${hillLights()}
    ${city()}
  </g></g>

  <rect x="-20" y="${HORIZON}" width="1640" height="330" fill="url(#pWater)" />
  <path class="p-shore" d="M-20 ${HORIZON}H1620" />
  ${reflections()}

  <g data-pan="0.14"><g data-depth="12">${bridge()}</g></g>

  <g data-pan="0.3">
    ${sampan(872, 626, 0.46, 'p-boat-far')}
    ${sampan(694, 692, 0.92, '')}
    ${sampan(1330, 662, 0.66, 'p-boat-far')}
  </g>
</svg>`;
