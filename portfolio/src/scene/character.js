// The glowing character. Every body part is a thick line drawn several times, wide to narrow,
// which gives a soft halo, a bright rim and a rounded "tube" shading without costly filters.
// The body changes shape on every frame, so it is painted on a canvas, which graphics cards
// handle far faster than SVG. His head and the things he holds keep their shape, so each is an
// SVG layer that only slides.
//
// Local coordinates: x = 0 is the middle of the body, y = 0 is the ground, up is negative.
// Everything is driven by the plain numbers in `pose`; change them and call render().

import { drawing, placed } from './desk.js';

// [how much wider than the part, colour variable in scene.css, strength]
const LAYERS = [
  [30, 'halo', 0.05],
  [18, 'halo', 0.09],
  [9, 'halo', 0.2],
  [3, 'rim', 1],
  [-4, 'b1', 1],
  [-11, 'b2', 1],
  [-21, 'b3', 1],
  [-35, 'b4', 1],
  [-54, 'b5', 1],
];
const layersFor = (width) => LAYERS.filter(([extra]) => width + extra > 6);

// The canvas covers this area around his feet: x, y, width, height.
const BODY_BOX = [-300, -560, 600, 670];

const HEAD = 212; // diameter
const TORSO = 170;
const ARM = 56;
const LEG = 62;
const STAND_CHEST = -381;
const SIT_CHEST = -280;
const TORSO_LENGTH = 120;
const CHEST_TO_HEAD = 202;
const SHIN = 101; // thigh is the same length

const HALF_STEP = 62;
export const FULL_HEIGHT = 723;
export const CYCLE_LENGTH = HALF_STEP * 4; // ground covered by one left-right cycle

// What he does in each section. Points are relative to the chest, [x, y]; left and right are
// the viewer's left and right.
const GESTURES = {
  cross: { left: { elbow: [-104, 66], hand: [52, 60] }, right: { elbow: [104, 52], hand: [-54, 24] } },
  phone: { left: { elbow: [-122, 74], hand: [-34, 116] }, right: { elbow: [134, 88], hand: [66, 98] } },
  present: { left: { elbow: [-130, 48], hand: [-112, 112] }, right: { elbow: [122, 40], hand: [204, -6] } },
  research: { left: { elbow: [-126, 66], hand: [-88, 78] }, right: { elbow: [126, 60], hand: [34, 70] } },
  award: { left: { elbow: [-146, 58], hand: [-74, 112] }, right: { elbow: [136, 48], hand: [176, -30] } },
  wave: { left: { elbow: [-108, 66], hand: [-100, 144] }, right: { elbow: [136, -8], hand: [168, -104] } },
};
const THINKING_HAND = { elbow: [-122, 62], hand: [-40, -58] }; // chin resting on the hand
const CHAIR_DROP = 78; // how far the body drops when he sits on the office chair

export const createPose = () => ({
  sit: 1, // 1 seated at the desk, 0 standing
  walk: 0, // 0 still, 1 mid-stride
  phase: 0, // walk cycle, in radians
  facing: 0, // -1 left, 0 towards the viewer, 1 right
  act: { cross: 0, phone: 0, present: 0, research: 0, award: 0, wave: 0 }, // 0..1 each
  swipe: 0, // finger on the phone, 0 low, 1 flicked up
  feed: 0, // how far the page on the phone has scrolled, 0..1 post
  lift: 0, // 0 finger on the screen, 1 lifted off it
  present: 0, // small talking movement of the open hand
  cheer: 0, // lifts the trophy
  scribble: 0, // pen moving along the line
  think: 0, // 0 writing, 1 looking up and thinking
  waving: -1, // -1..1, side to side
  breathe: 0,
  typing: { left: 0, right: 0 },
  gaze: { x: 0, y: 0.55 }, // -1..1 on both axes
  lids: { open: 1 },
});

const setter = (node, attr) => {
  let last = '';
  return (value) => {
    if (value === last) return;
    last = value;
    node.setAttribute(attr, value);
  };
};

// A part that never changes shape (the skull and ears), as SVG.
const solid = (width, d) =>
  layersFor(width)
    .map(([extra, colour, strength]) => `<path class="c-line" d="${d}" style="stroke:var(--c-${colour})" stroke-opacity="${strength}" stroke-width="${width + extra}" />`)
    .join('');

const n = (value) => value.toFixed(1);
const mix = (a, b, t) => a + (b - a) * t;
const mixPoint = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

// Two bones with a soft bend at the joint.
const limb = (start, joint, end, softness = 0.55) => {
  const path = new Path2D();
  path.moveTo(...start);
  path.lineTo(...mixPoint(start, joint, softness));
  path.quadraticCurveTo(...joint, ...mixPoint(end, joint, softness));
  path.lineTo(...end);
  return path;
};

const knee = ([hx, hy], [ax, ay], bend) => {
  const dx = ax - hx;
  const dy = ay - hy;
  const length = Math.hypot(dx, dy) || 1;
  const reach = Math.sqrt(Math.max(0, SHIN * SHIN - (length / 2) ** 2)) * bend;
  return [hx + dx / 2 + (dy / length) * reach, hy + dy / 2 - (dx / length) * reach];
};

// Where a foot is at a point in the walk cycle: planted and sliding back, then lifted forward.
const footStep = (phase) => {
  const t = (((phase / (Math.PI * 2)) % 1) + 1) % 1;
  if (t < 0.5) return { along: mix(1, -1, t * 2), lift: 0 };
  const u = (t - 0.5) * 2;
  return { along: -Math.cos(u * Math.PI), lift: Math.sin(u * Math.PI) };
};

const FACE = `
  <path class="c-nape" data-face="nape-left" d="M-190 -130H-46C-58 -92 -60 -52 -62 -18C-64 22 -72 60 -96 84H-190Z" />
  <path class="c-nape" data-face="nape-right" d="M190 -130H46C58 -92 60 -52 62 -18C64 22 72 60 96 84H190Z" />
  <g data-face="beard">
    <path class="c-beard" d="M-150 -14H-112C-100 -4 -92 14 -86 32C-78 52 -62 54 -46 45C-30 35 -14 32 0 37C14 32 30 35 46 45C62 54 78 52 86 32C92 14 100 -4 112 -14H150V130H-150Z" />
    <path class="c-mouth" d="M-21 60Q0 71 21 60" />
  </g>
  <g data-face="eyes">
    <path class="c-brow" d="M-52 -33Q-36 -43 -20 -35M20 -35Q36 -43 52 -33" />
    <g data-lids>
      <ellipse class="c-eye-glow" cx="-36" cy="-4" rx="19" ry="23" />
      <ellipse class="c-eye-glow" cx="36" cy="-4" rx="19" ry="23" />
      <ellipse class="c-eye" cx="-36" cy="-4" rx="10.5" ry="14.5" />
      <ellipse class="c-eye" cx="36" cy="-4" rx="10.5" ry="14.5" />
    </g>
  </g>`;

// Things he holds, drawn around (0, 0) = the hand.
// The posts on the screen repeat every SWIPE units, which is also how far one flick travels, so
// the page moves exactly with his finger and the loop has no visible seam.
const SWIPE = 54;
const POSTS = [0, 1, 2, 3]
  .map((i) => `<g transform="translate(0 ${i * SWIPE - 62})">
    <rect class="h-post" x="-31" y="0" width="62" height="26" rx="4" /><path class="h-graph" d="M-24 19L-10 11L2 15L22 6" />
    <path class="h-text" d="M-28 34H20M-28 42H4" /></g>`)
  .join('');
const PHONE = `
  <g transform="rotate(-4)">
    <ellipse class="h-shine" cx="0" cy="0" rx="82" ry="98" />
    <rect class="h-phone" x="-42" y="-72" width="84" height="144" rx="14" />
    <clipPath id="cScreen"><rect x="-35" y="-64" width="70" height="128" rx="7" /></clipPath>
    <g clip-path="url(#cScreen)"><rect class="h-screen" x="-35" y="-64" width="70" height="128" /><g data-feed>${POSTS}</g></g>
  </g>`;
const PEN = '<path class="h-pen" d="M16 -40L-6 14" /><path class="h-nib" d="M-6 14L-11 26" />';
const MEDAL = `
  <path class="h-ribbon" d="M-46 -70L0 26L46 -70" />
  <circle class="h-gold" cx="0" cy="46" r="27" />
  <path class="h-star" d="M0 30L4.700 40L15.500 41L7.300 48L9.700 59L0 53.500L-9.700 59L-7.300 48L-15.500 41L-4.700 40Z" />`;
const TROPHY = `
  <path class="h-handle" d="M-38 -138Q-72 -140 -66 -112Q-60 -90 -30 -88M38 -138Q72 -140 66 -112Q60 -90 30 -88" />
  <path class="h-gold" d="M-42 -152H42V-116Q42 -70 0 -66Q-42 -70 -42 -116Z" />
  <path class="h-gold" d="M-8 -68H8L12 -36H-12Z" />
  <path class="h-base" d="M-32 -38H32L38 -10H-38Z" />
  <path class="h-star" d="M0 -138L6 -124L21 -122.500L9.500 -113L13 -98L0 -106L-13 -98L-9.500 -113L-21 -122.500L-6 -124Z" />`;
const SPARKLE = '<path d="M0 -13Q2 -2 13 0Q2 2 0 13Q-2 2 -13 0Q-2 -2 0 -13Z" />';
const SPARKLES = [[-78, -176, 1], [70, -186, 1.25], [92, -128, 0.8], [-92, -112, 0.7]]
  .map(([x, y, size]) => `<g class="h-spark" transform="translate(${x} ${y}) scale(${size})">${SPARKLE}</g>`)
  .join('');
// Around his head while he thinks: letters of the languages he studies, and a small network.
const THOUGHTS = [
  '<text x="-164" y="-34">অ</text>',
  '<text class="t-alt" x="-196" y="-120">Σ</text>',
  '<text x="-128" y="-146">ক</text>',
  '<circle class="t-cloud" cx="112" cy="-84" r="7" /><circle class="t-cloud" cx="128" cy="-108" r="11" />',
  `<path class="t-cloud" d="M118 -140Q92 -146 100 -174Q92 -206 126 -212Q146 -244 184 -230Q222 -244 240 -212Q272 -202 262 -170Q264 -138 230 -138Z" />
   <path class="t-link" d="M138 -196L180 -212L222 -190M138 -196L180 -186L222 -190M138 -196L180 -160M138 -166L180 -212M138 -166L180 -186L222 -166M138 -166L180 -160L222 -166M180 -212L222 -166M180 -160L222 -190" />
   <path class="t-node" d="M138 -196h.1M138 -166h.1M180 -212h.1M180 -186h.1M180 -160h.1M222 -190h.1M222 -166h.1" />`,
];

const HAIR = `
  <path class="c-hair" d="M-105 -8C-116 -40 -112 -76 -88 -98C-78 -120 -46 -134 -18 -130C8 -144 52 -140 72 -118C100 -106 116 -66 105 -8C98 -20 95 -34 92 -48C78 -52 66 -60 58 -70C24 -56 -30 -54 -66 -70C-78 -62 -86 -56 -92 -46C-95 -34 -98 -20 -105 -8Z" />
  <path class="c-strand" d="M-74 -86C-50 -110 -14 -118 18 -112M-44 -80C-16 -98 24 -104 56 -92M-88 -72C-86 -82 -80 -92 -70 -100M84 -70C84 -84 78 -96 66 -106" />`;

// Everything on him that is an SVG layer: [name, area it covers, markup], back to front.
const PIECES = [
  ['medal', [-70, -90, 140, 180], MEDAL],
  ['phone', [-85, -100, 170, 200], PHONE],
  ['finger', [-70, -50, 90, 80], solid(20, 'M-12 0L-46 -12')],
  ['pen', [-30, -60, 60, 100], PEN],
  ['trophy', [-115, -215, 230, 230], TROPHY + SPARKLES],
  ['thoughts', [-250, -260, 530, 290], THOUGHTS.map((markup) => `<g class="t-thought">${markup}</g>`).join('')],
  [
    'head',
    [-160, -165, 320, 330],
    `<g data-face="ear-left">${solid(40, 'M0 6V12')}</g><g data-face="ear-right">${solid(40, 'M0 6V12')}</g>
    ${solid(HEAD, 'M-3 0H3')}
    <clipPath id="cHeadClip"><circle r="${HEAD / 2 - 1}" /></clipPath>
    <g clip-path="url(#cHeadClip)">${FACE}</g>
    <g data-face="hair">${HAIR}</g>
    <path data-face="near-ear" class="c-near-ear" d="M-13 -8A17 19 0 1 1 -11 24M-3 2A7 8 0 0 1 -2 15" />`,
  ],
];

export const createCharacter = (root) => {
  const pose = createPose();
  root.innerHTML =
    `<canvas class="c-canvas" style="${placed(BODY_BOX)};aspect-ratio:${BODY_BOX[2]}/${BODY_BOX[3]}"></canvas>` +
    PIECES.map(([name, box, markup]) => `<div class="s-layer" data-piece="${name}">${drawing(box, markup)}</div>`).join('');

  const canvas = root.querySelector('canvas');
  const ink = canvas.getContext('2d');
  let unit = 1; // screen pixels per drawing unit
  let sharpness = 1; // canvas pixels per drawing unit
  let colours = {};

  const readColours = () => {
    const style = getComputedStyle(canvas);
    for (const [, name] of LAYERS) colours[name] = style.getPropertyValue(`--c-${name}`).trim();
  };
  const resize = (screenUnit) => {
    unit = screenUnit;
    sharpness = unit * Math.min(2, devicePixelRatio || 1);
    const width = Math.round(BODY_BOX[2] * sharpness);
    const height = Math.round(BODY_BOX[3] * sharpness);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
  };

  const wipe = () => {
    ink.setTransform(1, 0, 0, 1, 0, 0);
    ink.clearRect(0, 0, canvas.width, canvas.height);
    ink.setTransform(sharpness, 0, 0, sharpness, -BODY_BOX[0] * sharpness, -BODY_BOX[1] * sharpness);
    ink.lineCap = 'round';
    ink.lineJoin = 'round';
  };
  const parts = { arm: layersFor(ARM), leg: layersFor(LEG), torso: layersFor(TORSO) };
  const widths = { arm: ARM, leg: LEG, torso: TORSO };
  const paint = (part, path, opacity = 1) => {
    for (const [extra, colour, strength] of parts[part]) {
      if (colours[colour] === 'transparent') continue;
      ink.globalAlpha = strength * opacity;
      ink.strokeStyle = colours[colour];
      ink.lineWidth = widths[part] + extra;
      ink.stroke(path);
    }
    ink.globalAlpha = 1;
  };

  // SVG layers: slide, fade, and switch off completely while unused.
  const pieces = {};
  for (const [name] of PIECES) {
    const { style } = root.querySelector(`[data-piece="${name}"]`);
    let last = '';
    let lastFade = '';
    pieces[name] = (amount, [x, y], turn = 0) => {
      const fade = amount.toFixed(2);
      if (fade !== lastFade) {
        lastFade = fade;
        style.opacity = fade;
        style.visibility = amount > 0 ? '' : 'hidden';
      }
      if (amount <= 0) return;
      const next = `translate3d(${(x * unit).toFixed(1)}px,${(y * unit).toFixed(1)}px,0) rotate(${turn.toFixed(1)}deg)`;
      if (next !== last) style.transform = last = next;
    };
  }

  const head = root.querySelector('[data-piece="head"] > svg');
  const feature = (name, attribute = 'transform') => setter(head.querySelector(`[data-face="${name}"]`), attribute);
  const move = {
    beard: feature('beard'),
    eyes: feature('eyes'),
    lids: setter(head.querySelector('[data-lids]'), 'transform'),
    napeLeft: feature('nape-left'),
    napeRight: feature('nape-right'),
    hair: feature('hair'),
    earLeft: feature('ear-left'),
    earRight: feature('ear-right'),
    nearEar: feature('near-ear'),
    nearEarFade: feature('near-ear', 'opacity'),
  };
  const scrollFeed = setter(root.querySelector('[data-feed]'), 'transform');
  const sparks = [...root.querySelectorAll('.h-spark')].map((node) => setter(node, 'opacity'));
  const thoughts = [...root.querySelectorAll('.t-thought')].map((node) => ({
    at: setter(node, 'transform'),
    fade: setter(node, 'opacity'),
  }));

  const render = () => {
    const { sit, walk, phase, facing, act, breathe, typing, think } = pose;
    const seated = Math.min(1, act.phone + act.research);
    // Some jobs lead his eyes: the phone follows each flick; research looks at the page, then up.
    const gaze = {
      x: mix(mix(pose.gaze.x, 0.05, act.phone * 0.8), mix(0.12, 0.5, think), act.research),
      y: mix(mix(pose.gaze.y, 0.95 - pose.swipe * 0.3, act.phone), mix(0.95, -0.95, think), act.research),
    };
    const turn = Math.min(1, Math.abs(facing));
    const lean = facing * walk * 9;

    const bob = walk * (13 - Math.abs(Math.sin(phase)) * 8);
    const chestY = mix(STAND_CHEST, SIT_CHEST, sit) + seated * CHAIR_DROP + bob + breathe * 3;
    const pelvisY = chestY + TORSO_LENGTH;

    const hands = {};
    const arms = {};
    const legs = {};
    const armInFront = {};
    for (const side of ['left', 'right']) {
      const out = side === 'left' ? -1 : 1;
      const step = footStep(side === 'left' ? phase : phase + Math.PI);

      // Legs. When seated the feet drop so the folded knees stay hidden behind the desk.
      const hip = [out * 36 * (1 - 0.75 * turn), pelvisY + 30];
      const ankle = [
        out * 42 * (1 - 0.8 * turn) + step.along * HALF_STEP * facing * walk,
        -31 - step.lift * 34 * walk + sit * 70,
      ];
      const bend = mix(out * 0.35, Math.sign(facing), turn);
      ankle[0] += out * 24 * seated;
      // On the chair the thighs point at the viewer, so the knee sits just in front of the seat.
      const k = mixPoint(knee(hip, ankle, bend), [out * 74, -126], seated);
      const toeX = ankle[0] + facing * 34 + out * 12 * (1 - turn);
      const toeY = ankle[1] + 3 + step.lift * 10 * walk;
      legs[side] = limb(hip, k, ankle, 0.6);
      legs[side].lineTo(toeX, toeY);

      // Arms: typing, hanging, swinging and crossed, blended.
      const shoulder = [lean + out * 66 * (1 - 0.82 * turn), chestY - 22];
      const swing = -step.along * walk * facing;
      const hangElbow = mixPoint([out * 106, chestY + 66], [shoulder[0] + swing * 44, chestY + 54], turn);
      const hangHand = mixPoint(
        [out * 98, chestY + 146],
        [shoulder[0] + swing * 88 + facing * 24, chestY + 122 - Math.abs(swing) * 16],
        turn
      );
      const lift = typing[side];
      let elbow = mixPoint(hangElbow, [out * 162, -180 - lift * 5], sit);
      let hand = mixPoint(hangHand, [out * 78, -100 - lift * 9], sit);
      let raised = 0;
      for (const name in GESTURES) {
        const amount = act[name];
        if (amount <= 0) continue;
        let { elbow: goalElbow, hand: goalHand } = GESTURES[name][side];
        if (name === 'research' && side === 'left') {
          goalElbow = mixPoint(goalElbow, THINKING_HAND.elbow, think);
          goalHand = mixPoint(goalHand, THINKING_HAND.hand, think);
        }
        let [handX, handY] = goalHand;
        if (side === 'right') {
          if (name === 'wave') {
            handX += pose.waving * 34;
            handY += Math.abs(pose.waving) * 10;
          } else if (name === 'phone') {
            handX += pose.lift * 16;
            handY -= pose.swipe * SWIPE;
          } else if (name === 'present') {
            handX -= pose.present * 16;
            handY += pose.present * 26 + gaze.y * 30;
          } else if (name === 'award') {
            handY -= pose.cheer * 16;
          } else if (name === 'research') {
            const writing = 1 - think;
            handX += (pose.scribble * 46 + Math.sin(pose.scribble * 40) * 3) * writing;
            handY += Math.cos(pose.scribble * 46) * 3 * writing;
          }
        }
        elbow = mixPoint(elbow, [goalElbow[0], chestY + goalElbow[1]], amount);
        hand = mixPoint(hand, [handX, chestY + handY], amount);
        raised = Math.max(raised, amount);
      }
      hands[side] = hand;

      arms[side] = limb(shoulder, elbow, hand, 0.62);
      // Facing left, the viewer sees the arm drawn on the right, and the other way round.
      const near = Math.max(0, -out * facing);
      armInFront[side] = Math.min(1, Math.max(near * 1.6, raised * 1.8));
    }

    // Paint back to front. Arms are painted behind the body (hanging, typing) and again in front
    // of it (crossed, or the near arm in side view); fading the front copy avoids a visible jump.
    wipe();
    if (sit < 1) {
      ink.fillStyle = `rgba(0,0,0,${(0.34 * (1 - sit)).toFixed(3)})`;
      ink.beginPath();
      ink.ellipse(0, 6, 118, 13, 0, 0, Math.PI * 2);
      ink.fill();
    }
    paint('arm', arms.left);
    paint('arm', arms.right);
    paint('leg', legs.left);
    paint('leg', legs.right);
    const torso = new Path2D();
    torso.moveTo(lean, chestY);
    torso.lineTo(0, pelvisY);
    ink.save();
    ink.scale(1 - 0.15 * turn, 1);
    paint('torso', torso);
    ink.restore();
    if (armInFront.left > 0) paint('arm', arms.left, armInFront.left);
    if (armInFront.right > 0) paint('arm', arms.right, armInFront.right);

    pieces.phone(act.phone, [hands.left[0] + 26, hands.left[1] - 60]);
    pieces.finger(act.phone, hands.right);
    if (act.phone > 0) scrollFeed(`translate(0 ${n(-pose.feed * SWIPE)})`);
    pieces.pen(act.research, [hands.right[0] - 8, hands.right[1]]);
    pieces.medal(act.award, [lean, chestY + 6]);
    pieces.trophy(act.award, hands.right);
    if (act.award > 0) sparks.forEach((fade, i) => fade(Math.abs(Math.sin(pose.cheer * 1.6 + i * 1.3)).toFixed(2)));

    // Head. Features slide further than the skull, which reads as the head turning.
    const headX = lean * 1.5 + gaze.x * 5;
    const headY = chestY - CHEST_TO_HEAD + breathe * 2 + gaze.y * 3;
    pieces.thoughts(think > 0 ? act.research : 0, [headX, headY]);
    thoughts.forEach(({ at, fade }, i) => {
      const shown = Math.min(1, Math.max(0, think * 2.6 - i * 0.4));
      fade(shown.toFixed(2));
      at(`translate(0 ${n((1 - shown) * 22)})`);
    });
    pieces.head(1, [headX, headY], gaze.x * 2.5 + lean * 0.3);
    move.beard(`translate(${n(gaze.x * 10 + facing * 34)} ${n(gaze.y * 6)})`);
    move.eyes(`translate(${n(gaze.x * 21 * (1 - turn * 0.6) + facing * 46)} ${n(gaze.y * 13)})`);
    move.lids(`translate(0 -4) scale(1 ${pose.lids.open.toFixed(2)}) translate(0 4)`);
    move.hair(`translate(${n(gaze.x * -3 - facing * 5)} ${n(gaze.y * 2)})`);
    move.napeLeft(`translate(${n(-62 + Math.max(0, facing) * 62)} 0)`);
    move.napeRight(`translate(${n(62 - Math.max(0, -facing) * 62)} 0)`);
    move.earLeft(`translate(${n(-105 + turn * 22)} 0)`);
    move.earRight(`translate(${n(105 - turn * 22)} 0)`);
    move.nearEar(`translate(${n(-facing * 44)} 2) scale(${facing > 0 ? -1 : 1} 1)`);
    move.nearEarFade(Math.max(0, (turn - 0.55) / 0.45).toFixed(2));
  };

  readColours();
  new MutationObserver(() => {
    readColours();
    render();
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] }); // day and night

  return { root, head, pose, render, resize };
};
