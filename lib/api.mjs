import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { DEFAULT_NAMES, PEOPLE, isNumber, isPerson } from '../public/challenge.js';

const COOKIE = 'meta';
const ONE_YEAR = 60 * 60 * 24 * 365;
const NAME_MAX = 20;
const LOGIN_WINDOW_MS = 10 * 60 * 1000;
export const LOGIN_MAX_FAILURES = 20;

const json = (body, status = 200, headers = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

const same = (x, y) => {
  const [hx, hy] = [x, y].map((v) => createHmac('sha256', 'cmp').update(String(v)).digest());
  return timingSafeEqual(hx, hy);
};

// O cookie deriva da senha: trocar a senha desconecta todos os aparelhos.
const sessionFor = (password) => createHmac('sha256', password).update('sessao-v1').digest('hex');

const readCookie = (req) =>
  (req.headers.get('cookie') ?? '')
    .split(';')
    .map((part) => part.trim().split('='))
    .find(([name]) => name === COOKIE)?.[1];

const readBody = async (req) => {
  try {
    const body = await req.json();
    return body && typeof body === 'object' ? body : {};
  } catch {
    return {};
  }
};

const cleanName = (value) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) : '';

// Freia quem tentar adivinhar a senha. Cada erro é uma chave própria, contada por janela de 10 minutos.
export async function login(req, { store, password, now = Date.now }) {
  if (!password) return json({ error: 'sem-senha-configurada' }, 500);
  const current = `falhas/${Math.floor(now() / LOGIN_WINDOW_MS)}/`;
  const { blobs: failures } = await store.list({ prefix: 'falhas/' });
  if (failures.filter(({ key }) => key.startsWith(current)).length >= LOGIN_MAX_FAILURES) {
    return json({ error: 'muitas-tentativas' }, 429);
  }
  const body = await readBody(req);
  if (typeof body.password !== 'string' || !same(body.password.trim().toLowerCase(), password.toLowerCase())) {
    await Promise.all([
      store.set(`${current}${randomUUID()}`, '1'),
      ...failures.filter(({ key }) => !key.startsWith(current)).map(({ key }) => store.delete(key)),
    ]);
    return json({ error: 'senha-errada' }, 401);
  }
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return json({ ok: true }, 200, {
    'Set-Cookie': `${COOKIE}=${sessionFor(password)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${ONE_YEAR}${secure}`,
  });
}

// Cada número pintado é uma chave própria (marks/a/10/<quando>). Assim os dois
// podem pintar ao mesmo tempo sem que uma gravação apague a outra.
const markPrefix = (who, n) => `marks/${who}/${n}/`;

async function readMarks(store) {
  const marks = { a: {}, b: {} };
  const { blobs } = await store.list({ prefix: 'marks/' });
  for (const { key } of blobs) {
    const [, who, rawNumber, rawAt] = key.split('/');
    const n = Number(rawNumber);
    const at = Number(rawAt);
    if (!isPerson(who) || !isNumber(n) || !Number.isFinite(at)) continue;
    marks[who][n] = Math.min(marks[who][n] ?? Infinity, at);
  }
  return marks;
}

async function setMark(store, { who, n, on }, now) {
  const { blobs } = await store.list({ prefix: markPrefix(who, n) });
  if (on) {
    if (blobs.length > 0) return Number(blobs[0].key.split('/')[3]);
    const at = now();
    await store.set(`${markPrefix(who, n)}${at}`, '1');
    return at;
  }
  await Promise.all(blobs.map(({ key }) => store.delete(key)));
  return null;
}

export async function api(req, { store, password, now = Date.now }) {
  if (!password) return json({ error: 'sem-senha-configurada' }, 500);
  if (!same(readCookie(req) ?? '', sessionFor(password))) return json({ error: 'entre-de-novo' }, 401);

  const route = `${req.method} ${new URL(req.url).pathname}`;

  if (route === 'GET /api/state') {
    const [names, marks] = await Promise.all([store.get('names', { type: 'json' }), readMarks(store)]);
    return json({ names: names ?? DEFAULT_NAMES, marks });
  }

  if (route === 'PUT /api/marks') {
    const { who, n, on } = await readBody(req);
    if (!isPerson(who) || !isNumber(n) || typeof on !== 'boolean') return json({ error: 'numero-invalido' }, 400);
    return json({ who, n, at: await setMark(store, { who, n, on }, now) });
  }

  if (route === 'PUT /api/names') {
    const body = await readBody(req);
    const names = Object.fromEntries(PEOPLE.map((who) => [who, cleanName(body[who])]));
    if (!names.a || !names.b) return json({ error: 'falta-nome' }, 400);
    await store.setJSON('names', names);
    return json({ names });
  }

  return json({ error: 'nao-encontrado' }, 404);
}
