import { GOAL_EACH, GOAL_TOTAL, LAST_NUMBER, PEOPLE, history, leader, sum } from './challenge.js';
import { createScene } from './scene.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const money = (value) => `R$ ${value.toLocaleString('pt-BR')}`;
const POLL_MS = 8000;
const TRUST_LOCAL_MS = 90000;
const LOG_SHORT = 6;

const remember = {
  get me() { try { return localStorage.getItem('me'); } catch { return null; } },
  set me(who) { try { localStorage.setItem('me', who); } catch { /* navegação privada */ } },
};

let me = remember.me;
let names = null;
let server = { a: {}, b: {} };
let tab = 'both';
let logOpen = false;
let updateScene;
// O que acabei de tocar vale mais que a leitura do servidor até ela se atualizar.
const local = new Map();

class ApiError extends Error {
  constructor(status, code) { super(code); this.status = status; }
}

async function request(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error);
  return data;
}

function currentMarks() {
  const marks = { a: { ...server.a }, b: { ...server.b } };
  for (const { who, n, at } of local.values()) {
    if (at === null) delete marks[who][n];
    else marks[who][n] = at;
  }
  return marks;
}

function acceptState(state) {
  names = state.names;
  server = state.marks;
  for (const [key, item] of local) {
    const agrees = (item.n in server[item.who]) === (item.at !== null);
    if (!item.saving && (agrees || Date.now() > item.until)) local.delete(key);
  }
}

/* ---------- Entrada ---------- */

const gate = $('#gate');

function showGate(html) {
  $('#app').hidden = true;
  gate.hidden = false;
  gate.innerHTML = html;
}

function fail(form, message) {
  const box = $('.error', form);
  box.textContent = message;
  box.hidden = false;
}

function onSubmit(form, action) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = $('[type=submit]', form);
    button.disabled = true;
    $('.error', form).hidden = true;
    try {
      await action(new FormData(form));
    } catch (error) {
      fail(form, error.userMessage ?? 'Não deu para conectar. Confira a internet e tente de novo.');
    } finally {
      button.disabled = false;
    }
  });
}

function askPassword() {
  showGate(`
    <form class="card">
      <h1>Meta a dois</h1>
      <p>R$ 40.200 em 2027, um número de cada vez.</p>
      <label>Senha de vocês<input name="password" type="password" required autocomplete="current-password" autocapitalize="none"></label>
      <p class="error" role="alert" hidden></p>
      <button class="btn" type="submit">Entrar</button>
    </form>`);
  onSubmit($('form', gate), async (data) => {
    try {
      await request('POST', '/api/login', { password: data.get('password') });
    } catch (error) {
      if (error.status === 401) error.userMessage = 'Senha errada. Confira e tente de novo.';
      if (error.status === 429) error.userMessage = 'Muitas tentativas erradas. Espere 10 minutos e tente de novo.';
      throw error;
    }
    await start();
  });
}

function askWho() {
  showGate(`
    <div class="card">
      <h1>Quem usa este celular?</h1>
      <p>Aqui só a sua cartela pode ser pintada. A outra fica só para ver.</p>
      <button class="btn btn-a" type="button" data-pick="a"></button>
      <button class="btn btn-b" type="button" data-pick="b"></button>
    </div>`);
  $$('[data-pick]', gate).forEach((button) => {
    button.textContent = names[button.dataset.pick];
    button.addEventListener('click', () => {
      me = remember.me = button.dataset.pick;
      tab = me;
      route();
    });
  });
}

function showLoadError() {
  showGate(`
    <div class="card">
      <h1>Não carregou</h1>
      <p>O progresso de vocês está salvo. Confira a internet e tente de novo.</p>
      <button class="btn" type="button">Tentar de novo</button>
    </div>`);
  $('button', gate).addEventListener('click', start);
}

function route() {
  if (!PEOPLE.includes(me)) return askWho();
  gate.hidden = true;
  $('#app').hidden = false;
  render();
}

async function start() {
  try {
    acceptState(await request('GET', '/api/state'));
    route();
  } catch (error) {
    if (error.status === 401) askPassword();
    else showLoadError();
  }
}

/* ---------- Telas ---------- */

function buildGrid() {
  const cells = Array.from({ length: LAST_NUMBER }, (_, i) => {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.dataset.n = i + 1;
    cell.textContent = i + 1;
    return cell;
  });
  $('#grid').replaceChildren(...cells);
  $('#grid').addEventListener('click', ({ target }) => {
    const cell = target.closest('button');
    if (!cell || tab !== me) return;
    const n = Number(cell.dataset.n);
    if (n in currentMarks()[me]) {
      toast(`Tirar os ${money(n)}?`, 'Tirar', () => paint(n, false), 5000);
    } else {
      paint(n, true);
    }
  });
}

const when = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function renderBoth(marks) {
  const totals = { a: sum(marks.a), b: sum(marks.b) };
  const joint = totals.a + totals.b;
  const ahead = leader(marks);
  const count = Object.keys(marks.a).length + Object.keys(marks.b).length;

  updateScene(marks, ahead, `Cidade à noite com ${count} de 400 janelas acesas, uma para cada número pintado`);
  $('#total-saved').textContent = money(joint);
  $('#total-left').textContent = joint >= GOAL_TOTAL
    ? 'Vocês conseguiram! A cidade inteira está acesa.'
    : `Faltam ${money(GOAL_TOTAL - joint)}. Cada número pintado acende uma janela.`;
  $('#joint-bar').setAttribute('aria-label', `${money(joint)} de ${money(GOAL_TOTAL)}`);
  $('#joint-bar .fill-a').style.width = `${(totals.a / GOAL_TOTAL) * 100}%`;
  $('#joint-bar .fill-b').style.width = `${(totals.b / GOAL_TOTAL) * 100}%`;

  for (const who of PEOPLE) {
    const row = $(`.racer[data-who=${who}]`);
    $(`[data-sum=${who}]`).textContent = money(totals[who]);
    $('.bar i', row).style.width = `${(totals[who] / GOAL_EACH) * 100}%`;
    row.classList.toggle('ahead', ahead === who);
  }
  $('#gap').textContent = ahead
    ? `${names[ahead]} está ${money(Math.abs(totals.a - totals.b))} na frente.`
    : joint ? 'Empate!' : 'Quem pinta o primeiro número?';

  const entries = history(marks);
  $('#log-empty').hidden = entries.length > 0;
  $('#log-more').hidden = entries.length <= LOG_SHORT;
  $('#log-more').textContent = logOpen ? 'Ver menos' : `Ver todos (${entries.length})`;
  $('#log').replaceChildren(...(logOpen ? entries : entries.slice(0, LOG_SHORT)).map(({ who, n, at }) => {
    const item = document.createElement('li');
    const dot = document.createElement('i');
    const name = document.createElement('span');
    const time = document.createElement('time');
    const value = document.createElement('b');
    dot.className = `dot-${who}`;
    name.textContent = names[who];
    time.textContent = when.format(at);
    time.dateTime = new Date(at).toISOString();
    value.textContent = money(n);
    item.append(dot, name, time, value);
    return item;
  }));
}

function renderPerson(marks, who) {
  const mine = who === me;
  const total = sum(marks[who]);
  const count = Object.keys(marks[who]).length;
  $('#view-person').dataset.who = who;
  $('#person-title').textContent = mine ? 'Guardou? Pinta!' : `Cartela de ${names[who]}`;
  $('#person-sum').textContent = money(total);
  $('#person-fill').className = `fill-${who}`;
  $('#person-fill').style.width = `${(total / GOAL_EACH) * 100}%`;
  $('#person-note').textContent = count === LAST_NUMBER
    ? 'Cartela completa!'
    : mine
      ? `${count} de 200 pintados. Guardou R$ 10, pinta o 10.`
      : `${count} de 200 pintados. Só ${names[who]} pinta aqui.`;
  for (const cell of $('#grid').children) {
    const n = cell.dataset.n;
    const on = n in marks[who];
    cell.classList.toggle('on', on);
    cell.setAttribute('aria-label', `${money(Number(n))}${on ? ', pintado' : ''}`);
    cell.setAttribute('aria-pressed', on);
    cell.disabled = !mine;
  }
}

function render() {
  const marks = currentMarks();
  $$('[data-name]').forEach((node) => { node.textContent = names[node.dataset.name]; });
  $$('.tabs button').forEach((button) => {
    if (button.dataset.tab === tab) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  $('#view-both').hidden = tab !== 'both';
  $('#view-person').hidden = tab === 'both';
  if (tab === 'both') renderBoth(marks);
  else renderPerson(marks, tab);
}

/* ---------- Pintar ---------- */

const queues = new Map();

function paint(n, on) {
  const who = me;
  const key = `${who}/${n}`;
  const item = { who, n, at: on ? Date.now() : null, saving: true, until: Infinity };
  local.set(key, item);
  render();
  if (on) {
    const cell = $(`#grid [data-n="${n}"]`);
    cell.classList.remove('pop');
    void cell.offsetWidth;
    cell.classList.add('pop');
    toast(`${money(n)} ${n === 1 ? 'guardado' : 'guardados'}`, 'Desfazer', () => paint(n, false));
  } else {
    toast(`${money(n)} ${n === 1 ? 'tirado' : 'tirados'} da cartela`);
  }

  // Toques seguidos no mesmo número são gravados na ordem em que foram feitos.
  const job = (queues.get(key) ?? Promise.resolve()).then(async () => {
    try {
      const saved = await request('PUT', '/api/marks', { who, n, on });
      item.at = saved.at;
      item.until = Date.now() + TRUST_LOCAL_MS;
    } catch (error) {
      if (local.get(key) === item) {
        local.delete(key);
        render();
        if (error.status === 401) return askPassword();
        toast(`${money(n)}: não salvou.`, 'Tentar de novo', () => paint(n, on), 10000);
      }
    } finally {
      item.saving = false;
    }
  });
  queues.set(key, job);
  job.finally(() => { if (queues.get(key) === job) queues.delete(key); });
}

let toastTimer;
function toast(message, action, run, ms = 4000) {
  const box = $('#toast');
  const button = $('button', box);
  $('span', box).textContent = message;
  button.hidden = !action;
  button.textContent = action ?? '';
  button.onclick = () => { box.hidden = true; run(); };
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, ms);
}

/* ---------- Ajustes ---------- */

function setupSettings() {
  const dialog = $('#settings');
  const form = $('#settings-form');
  $('#open-settings').addEventListener('click', () => {
    form.elements.a.value = names.a;
    form.elements.b.value = names.b;
    form.elements.me.value = me;
    $('.error', form).hidden = true;
    dialog.showModal();
  });
  $('#close-settings').addEventListener('click', () => dialog.close());
  onSubmit(form, async (data) => {
    if (data.get('a') !== names.a || data.get('b') !== names.b) {
      names = (await request('PUT', '/api/names', { a: data.get('a'), b: data.get('b') })).names;
    }
    me = remember.me = data.get('me');
    dialog.close();
    render();
  });
}

/* ---------- Sincronizar ---------- */

async function sync() {
  if (document.hidden || $('#app').hidden) return;
  try {
    acceptState(await request('GET', '/api/state'));
    $('#offline').hidden = true;
    if (!$('#app').hidden) render();
  } catch (error) {
    if (error.status === 401) askPassword();
    else $('#offline').hidden = false;
  }
}

updateScene = createScene($('#scene'));
buildGrid();
setupSettings();
$$('.tabs button').forEach((button) => button.addEventListener('click', () => {
  tab = button.dataset.tab;
  $('#toast').hidden = true;
  render();
  scrollTo(0, 0);
}));
$('#log-more').addEventListener('click', () => { logOpen = !logOpen; render(); });
document.addEventListener('visibilitychange', sync);
addEventListener('online', sync);
setInterval(sync, POLL_MS);
start();
