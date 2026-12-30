// Everything around the character: the quay, the desk he starts at, and the furniture and props
// of each section. Each moving thing is its own layer, so the browser can slide it without
// redrawing its neighbours. Layers marked "local" are drawn with (0, 0) on the ground line.

export const SCENE = { width: 900, height: 760 };

// A layer whose drawing covers x..x+w, y..y+h around its own ground point.
export const placed = ([x, y, w]) =>
  `width:${(w / 9).toFixed(3)}%;margin:${(y / 9).toFixed(3)}% 0 0 ${(x / 9).toFixed(3)}%`;
export const drawing = (box, body) =>
  `<svg viewBox="${box.join(' ')}" style="${placed(box)}" aria-hidden="true" focusable="false">${body}</svg>`;
const local = (attrs, box, body) => `
<div class="s-layer" ${attrs}>${drawing(box, body)}</div>`;

// Joints between the deck slabs, slanted towards the viewer.
const seams = () => {
  let d = '';
  for (let x = -2310; x < 2400; x += 210) d += `M${x} -58L${x * 1.06} 58`;
  return d;
};

const bollard = (x) => `
  <g transform="translate(${x} -44)">
    <path class="k-bollard" d="M-15 0V-26Q-24 -30 -24 -39Q-24 -48 0 -48Q24 -48 24 -39Q24 -30 15 -26V0Z" />
  </g>`;

// Office chair from the front: mesh back, arm rests, gas lift and a five-star base.
const CHAIR = `
  <path class="k-metal" d="M0 -40L-96 -14M0 -40L96 -14M0 -40L-54 0M0 -40L54 0M0 -104V-36" />
  <circle class="k-wheel" cx="-98" cy="-8" r="10" /><circle class="k-wheel" cx="98" cy="-8" r="10" />
  <circle class="k-wheel" cx="-55" cy="4" r="11" /><circle class="k-wheel" cx="55" cy="4" r="11" />
  <path class="k-chair" d="M-104 -398Q0 -424 104 -398Q134 -390 134 -360L122 -186Q120 -160 94 -158H-94Q-120 -160 -122 -186L-134 -360Q-134 -390 -104 -398Z" />
  <path class="k-mesh" d="M-114 -352Q0 -372 114 -352M-112 -318Q0 -338 112 -318M-110 -284Q0 -304 110 -284M-108 -250Q0 -270 108 -250M-106 -216Q0 -236 106 -216" />
  <path class="k-metal" d="M-150 -196V-128Q-150 -116 -136 -116H-96M150 -196V-128Q150 -116 136 -116H96" />
  <rect class="k-chair" x="-178" y="-212" width="54" height="18" rx="9" /><rect class="k-chair" x="124" y="-212" width="54" height="18" rx="9" />
  <rect class="k-chair" x="-116" y="-136" width="232" height="34" rx="16" />`;

// Standing desk where he demos his projects: code on the left of the screen, results on the right.
const DEMO_DESK = `
  <path class="k-metal" d="M-288 -240V-6M-112 -240V-6M-322 -4H-254M-146 -4H-78M-288 -70H-112" />
  <path class="k-metal" d="M-234 -282V-256M-266 -256H-202" />
  <rect class="k-screen" x="-330" y="-410" width="192" height="130" rx="9" />
  <path class="k-code k-code-a" d="M-316 -388H-286M-306 -372H-268M-306 -356H-280M-316 -324H-292" />
  <path class="k-code k-code-b" d="M-280 -388H-258M-306 -340H-262M-284 -324H-266M-316 -308H-276" />
  <g class="k-bars"><rect x="-240" y="-330" width="16" height="32" /><rect x="-217" y="-350" width="16" height="52" /><rect x="-194" y="-368" width="16" height="70" /><rect x="-171" y="-388" width="16" height="90" /></g>
  <path class="k-code k-code-b" d="M-244 -296H-150" />
  <rect class="k-table" x="-346" y="-254" width="280" height="16" rx="6" />`;

// Research desk, drawn in front of him: books, an open notebook and a glass of cha.
const STUDY_DESK = `
  <rect class="k-panel" x="-226" y="-184" width="452" height="172" />
  <path class="k-panel-line" d="M-78 -184V-12M78 -184V-12M-226 -98H-78M-164 -140H-140M-164 -56H-140" />
  <path class="k-metal" d="M-238 -184V-2M238 -184V-2" />
  <path class="k-page" d="M-34 -204L-16 -226H54L56 -204ZM56 -204L54 -226H124L144 -204Z" />
  <path class="k-page-line" d="M-10 -219H46M-14 -212H48M62 -219H112M62 -212H94" />
  <g class="k-books">
    <rect class="k-book-1" x="-246" y="-220" width="92" height="18" rx="3" /><rect class="k-book-2" x="-238" y="-238" width="82" height="18" rx="3" />
    <rect class="k-book-3" x="-244" y="-257" width="86" height="19" rx="3" /><rect class="k-book-1" x="-232" y="-273" width="70" height="16" rx="3" />
    <path class="k-page-line" d="M-232 -211H-206M-226 -229H-204M-232 -247H-200M-222 -265H-204" />
  </g>
  <path class="d-tea" d="M187 -238H217L213 -204H191Z" /><path class="k-glass" d="M184 -250H220L214 -203H190Z" />
  <rect class="k-table" x="-256" y="-203" width="512" height="19" rx="6" />`;

export const deskMarkup = () => `
<svg class="s-defs" width="0" height="0" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="dTop" x1="0" y1="0" x2="0" y2="1">
      <stop class="d-top-a" offset="0" /><stop class="d-top-b" offset="1" />
    </linearGradient>
    <linearGradient id="dFront" x1="0" y1="0" x2="0" y2="1">
      <stop class="d-front-a" offset="0" /><stop class="d-front-b" offset="1" />
    </linearGradient>
    <linearGradient id="dLid" x1="0" y1="0" x2=".6" y2="1">
      <stop class="d-lid-a" offset="0" /><stop class="d-lid-b" offset="1" />
    </linearGradient>
    <linearGradient id="dBeam" x1=".85" y1="0" x2=".3" y2="1">
      <stop class="d-warm" offset="0" stop-opacity=".42" /><stop class="d-warm" offset="1" stop-opacity="0" />
    </linearGradient>
    <radialGradient id="dPool">
      <stop class="d-warm" offset="0" stop-opacity=".5" /><stop class="d-warm" offset="1" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="dScreen">
      <stop class="d-screen" offset="0" stop-opacity=".55" /><stop class="d-screen" offset="1" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="dAura">
      <stop class="d-aura" offset="0" stop-opacity=".34" /><stop class="d-aura" offset="1" stop-opacity="0" />
    </radialGradient>
  </defs>
</svg>
${local('data-aura-follow', [-440, -400, 880, 800], '<ellipse data-aura rx="430" ry="390" fill="url(#dAura)" />')}
${local(
  'data-deck',
  [-2400, -100, 4800, 1100],
  `<rect class="k-top" x="-2400" y="-58" width="4800" height="116" />
  <rect class="k-front" x="-2400" y="58" width="4800" height="1000" />
  <path class="k-edge" d="M-2400 -58H2400M-2400 58H2400" />
  <path class="k-seam" d="${seams()}" />
  ${[-2100, -1500, -900, -300, 300, 900, 1500, 2100].map(bollard).join('')}`
)}
${local('data-prop="skills"', [-190, -430, 380, 450], CHAIR)}
${local('data-prop="research"', [-190, -430, 380, 450], CHAIR)}
<div class="s-layer" data-figure><div data-character></div></div>
${local('data-prop="projects"', [-360, -420, 300, 430], DEMO_DESK)}
${local('data-prop="research"', [-265, -285, 530, 295], STUDY_DESK)}
<div class="s-layer" data-desk>
<svg class="s-full" viewBox="0 0 ${SCENE.width} ${SCENE.height}" aria-hidden="true" focusable="false">
  <g data-screen-fade><ellipse data-screen cx="450" cy="446" rx="120" ry="60" fill="url(#dScreen)" /></g>

  <!-- Desk: far wider than the viewBox so it reaches both screen edges -->
  <rect x="-1400" y="604" width="3400" height="44" fill="url(#dTop)" />
  <rect x="-1400" y="648" width="3400" height="140" fill="url(#dFront)" />
  <path class="d-edge" d="M-1400 604H2000" />
  <path class="d-edge d-edge-soft" d="M-1400 648H2000" />

  <g data-lamp-light>
    <path d="M663 352L752 388L800 622H396Z" fill="url(#dBeam)" />
    <ellipse cx="612" cy="622" rx="230" ry="26" fill="url(#dPool)" />
  </g>

  <!-- Laptop, seen from behind -->
  <path class="d-shadow" d="M286 626H614L640 640H260Z" />
  <g data-lid>
  <path class="d-glow" d="M332 440H568Q580 440 581 452L596 620H304L319 452Q320 440 332 440Z" />
  <path class="d-lid" d="M332 440H568Q580 440 581 452L596 620H304L319 452Q320 440 332 440Z" />
  <path class="d-logo" d="M428 552V508L450 534L472 508V552" />
  </g>
  <path class="d-base" d="M290 620H610V625Q610 630 604 630H296Q290 630 290 625Z" />

  <!-- Clock: real time in Chattogram -->
  <g transform="translate(74 562)">
    <rect class="d-object" width="102" height="60" rx="9" />
    <path class="d-object" d="M16 60L10 66M86 60L92 66" />
    <text class="d-time" x="51" y="33" text-anchor="middle" data-time>00:00</text>
    <text class="d-place" x="51" y="50" text-anchor="middle">CTG</text>
  </g>

  <!-- A glass of cha -->
  <g transform="translate(206 552)">
    <path class="d-tea" d="M4.500 18H43.500L38.500 68Q38 71 34 71H14Q10 71 9.500 68Z" />
    <path class="d-object d-glass" d="M2 0H46L39 70Q38.500 74 34 74H14Q9.500 74 9 70Z" />
    <path class="d-shine" d="M11 10L15 60" />
    <g class="d-steam">
      <path data-steam d="M16 -8C8 -22 24 -32 16 -48" />
      <path data-steam d="M31 -8C23 -24 39 -36 31 -56" />
    </g>
  </g>

  <!-- Lamp -->
  <g>
    <path class="d-arm" d="M776 618L812 468L728 344" />
    <circle class="d-joint" cx="812" cy="468" r="8" />
    <ellipse class="d-object d-solid" cx="776" cy="620" rx="50" ry="10" />
    <g transform="translate(722 338) rotate(24)">
      <ellipse data-bulb class="d-bulb" cx="-2" cy="36" rx="44" ry="11" />
      <path class="d-shade" d="M-15 -34Q0 -42 15 -34L50 34Q0 48 -52 34Z" />
    </g>
  </g>
</svg>
</div>`;
