// A janela da sala: a cidade tem 400 janelas, uma para cada número das duas cartelas.
const NS = 'http://www.w3.org/2000/svg';
const BUILDINGS = [[3, 14], [4, 10], [4, 18], [3, 17], [5, 16], [3, 21], [4, 13]]; // colunas x andares = 400
const PITCH_X = 9.6;
const PITCH_Y = 8.6;
const GROUND = 226;

const el = (tag, attrs = {}, ...children) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
};

// Embaralha sempre do mesmo jeito, para cada número ter a sua janela fixa.
function shuffled(size) {
  const list = Array.from({ length: size }, (_, i) => i);
  let seed = 2027;
  for (let i = size - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const j = Math.floor((seed / 2147483648) * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function person(who, x) {
  const shirt = `var(--${who})`;
  const line = { stroke: 'var(--ink)', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
  const flip = who === 'a' ? 1 : -1;
  return el('g', { class: `figure figure-${who}`, transform: `translate(${x} 0)` },
    el('path', { d: 'M-25 292c0-24 9-37 25-37s25 13 25 37z', fill: shirt, ...line }),
    el('path', { d: `M${22 * flip} 276c${10 * flip} -2 ${15 * flip} -8 ${18 * flip} -18`, fill: 'none', ...line, 'stroke-width': 9 }),
    el('path', { d: `M${22 * flip} 276c${10 * flip} -2 ${15 * flip} -8 ${18 * flip} -18`, fill: 'none', ...line, stroke: shirt, 'stroke-width': 4.5 }),
    ...(who === 'b' ? [el('path', { d: 'M-31 262c-6-30-4-62 31-62s37 32 31 62q-31 10-62 0z', fill: 'var(--hair)', ...line })] : []),
    el('circle', { cx: 0, cy: 230, r: 27, fill: 'var(--paper)', ...line }),
    ...(who === 'b' ? [el('path', { d: 'M-27 228c2-34 52-34 54 0-14-2-24-8-29-17-4 9-13 15-25 17z', fill: 'var(--hair)', ...line })] : []),
    ...(who === 'a' ? [el('path', { d: 'M-27 232c-7-26 4-39 20-38 3-4 8-5 12-4-1 2-1 3 0 4 17 0 27 14 22 38-4-4-6-9-6-15-8 1-14-1-19-6-5 5-13 7-22 6-1 6-3 11-7 15z', fill: 'var(--hair)', ...line })] : []),
    el('path', { d: 'M-15 227q5-6 10 0M5 227q5-6 10 0', fill: 'none', ...line }),
    el('path', { class: 'mouth-open', d: 'M-10 236h20q-2 12-10 12t-10-12z', fill: 'var(--ink)', ...line, 'stroke-width': 2 }),
    el('path', { class: 'mouth-soft', d: 'M-8 238q8 7 16 0', fill: 'none', ...line }),
    el('path', { class: 'figure-crown', d: 'M-16 206l-3-19 11 8 8-13 8 13 11-8-3 19z', fill: 'var(--gold)', ...line, 'stroke-width': 2.5 }),
  );
}

export function createScene(host) {
  const lights = [];
  const city = el('g');
  let x = 38;
  BUILDINGS.forEach(([cols, floors], b) => {
    const width = cols * PITCH_X + 5;
    const top = GROUND - floors * PITCH_Y - 6;
    city.append(el('rect', { x, y: top, width, height: 260 - top, fill: b % 2 ? 'var(--building-1)' : 'var(--building-2)' }));
    for (let f = 0; f < floors; f++) {
      for (let c = 0; c < cols; c++) {
        const light = el('rect', { class: 'light', x: (x + 5 + c * PITCH_X).toFixed(1), y: (top + 6 + f * PITCH_Y).toFixed(1), width: 5, height: 5.4, rx: 0.8 });
        lights.push(light);
        city.append(light);
      }
    }
    x += width + 1.5;
  });

  const stars = [[60, 34], [96, 58], [128, 30], [168, 44], [214, 26], [246, 62], [318, 88], [74, 78], [286, 28]]
    .map(([cx, cy], i) => el('circle', { cx, cy, r: i % 3 ? 1 : 1.6, fill: 'var(--paper)' }));

  const svg = el('svg', { viewBox: '0 0 360 292', role: 'img' },
    el('rect', { x: 26, y: 8, width: 308, height: 236, fill: 'var(--night)' }),
    ...stars,
    el('path', { d: 'M306 28a19 19 0 1 0 15 30 16 16 0 0 1-15-30z', fill: 'var(--moon)' }),
    city,
    el('rect', { x: 26, y: 8, width: 308, height: 236, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 15 }),
    el('rect', { x: 26, y: 8, width: 308, height: 236, fill: 'none', stroke: 'var(--wood)', 'stroke-width': 10 }),
    el('path', { d: 'M-4-4h40c4 70-2 160-16 240H-4zM364-4h-40c-4 70 2 160 16 240h24z', fill: 'var(--curtain)', stroke: 'var(--ink)', 'stroke-width': 3 }),
    el('path', { d: 'M10-4c3 80 1 160-4 238M24-4c3 80-2 160-10 238M350-4c-3 80-1 160 4 238M336-4c-3 80 2 160 10 238', fill: 'none', stroke: 'var(--curtain-fold)', 'stroke-width': 3 }),
    el('path', { d: 'M-10 292v-26q0-13 14-13h352q14 0 14 13v26z', fill: 'var(--sofa)', stroke: 'var(--ink)', 'stroke-width': 3 }),
    el('path', { d: 'M180 253v40', stroke: 'var(--sofa-seam)', 'stroke-width': 3 }),
    person('a', 118),
    person('b', 242),
  );
  host.replaceChildren(svg);

  const order = shuffled(lights.length);
  const lightFor = (who, n) => lights[order[(who === 'a' ? 0 : 200) + n - 1]];

  return function update(marks, ahead, label) {
    for (const who of ['a', 'b']) {
      for (let n = 1; n <= 200; n++) lightFor(who, n).classList.toggle(`lit-${who}`, n in marks[who]);
    }
    svg.dataset.ahead = ahead ?? '';
    svg.setAttribute('aria-label', label);
  };
}
