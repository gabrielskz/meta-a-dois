import test from 'node:test';
import assert from 'node:assert/strict';
import { LOGIN_MAX_FAILURES, api, login } from '../lib/api.mjs';
import { memoryStore } from '../lib/memory-store.mjs';
import { GOAL_EACH, GOAL_TOTAL, history, leader, sum } from '../public/challenge.js';

const password = 'Senha-Boa-123';
const call = (method, path, body, cookie) =>
  new Request(`https://app.test${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(cookie && { cookie }) },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });

async function setup() {
  const store = memoryStore();
  let clock = 1000;
  const reply = await login(call('POST', '/api/login', { password }), { store, password });
  const cookie = reply.headers.get('set-cookie').split(';')[0];
  const send = async (method, path, body) => {
    const res = await api(call(method, path, body, cookie), { store, password, now: () => clock++ });
    return { status: res.status, body: await res.json() };
  };
  return { store, send, reply };
}

test('as duas cartelas somam os R$ 40.200 do desafio', () => {
  assert.equal(GOAL_EACH, 20100);
  assert.equal(GOAL_TOTAL, 40200);
});

test('soma, líder, empate e histórico', () => {
  const marks = { a: { 10: 5, 3: 9 }, b: { 13: 7 } };
  assert.equal(sum(marks.a), 13);
  assert.equal(leader(marks), null);
  assert.equal(leader({ a: { 200: 1 }, b: { 199: 1 } }), 'a');
  assert.equal(leader({ a: {}, b: { 1: 1 } }), 'b');
  assert.deepEqual(history(marks).map((x) => x.n), [3, 13, 10]);
});

test('senha errada, sem cookie ou com cookie falso não entra', async () => {
  for (const wrong of ['x', '', 5, null]) {
    const res = await login(call('POST', '/api/login', { password: wrong }), { store: memoryStore(), password });
    assert.equal(res.status, 401);
    assert.equal(res.headers.get('set-cookie'), null);
  }
  const store = memoryStore();
  for (const cookie of [undefined, 'meta=abc', 'meta=']) {
    assert.equal((await api(call('GET', '/api/state', undefined, cookie), { store, password })).status, 401);
  }
});

test('sem senha configurada o app não abre para ninguém', async () => {
  assert.equal((await login(call('POST', '/api/login', { password: '' }), { store: memoryStore() })).status, 500);
  assert.equal((await api(call('GET', '/api/state'), { store: memoryStore() })).status, 500);
});

test('o celular põe maiúscula sozinho e a senha ainda funciona; cookie é protegido', async () => {
  const res = await login(call('POST', '/api/login', { password: ' SENHA-boa-123 ' }), { store: memoryStore(), password });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('set-cookie'), /HttpOnly.*SameSite=Lax.*Secure/);
});

test('pintar salva, pintar de novo mantém a data e tirar apaga', async () => {
  const { send, store } = await setup();
  const first = await send('PUT', '/api/marks', { who: 'a', n: 10, on: true });
  const again = await send('PUT', '/api/marks', { who: 'a', n: 10, on: true });
  assert.equal(first.body.at, again.body.at);
  await send('PUT', '/api/marks', { who: 'a', n: 100, on: true });
  await send('PUT', '/api/marks', { who: 'a', n: 10, on: false });
  assert.deepEqual(Object.keys((await send('GET', '/api/state')).body.marks.a), ['100']);
  assert.equal(store.data.size, 1);
});

test('os dois pintando ao mesmo tempo não perdem nada', async () => {
  const { send } = await setup();
  await Promise.all(Array.from({ length: 200 }, (_, i) => i + 1).flatMap((n) => [
    send('PUT', '/api/marks', { who: 'a', n, on: true }),
    send('PUT', '/api/marks', { who: 'b', n, on: true }),
  ]));
  const { marks } = (await send('GET', '/api/state')).body;
  assert.equal(sum(marks.a) + sum(marks.b), GOAL_TOTAL);
});

test('recusa número, pessoa ou corpo inválido', async () => {
  const { send, store } = await setup();
  for (const body of [{ who: 'a', n: 0, on: true }, { who: 'a', n: 201, on: true }, { who: 'a', n: 1.5, on: true }, { who: 'c', n: 1, on: true }, { who: 'a', n: '1', on: true }, { who: 'a', n: 1 }, 'lixo']) {
    assert.equal((await send('PUT', '/api/marks', body)).status, 400);
  }
  assert.equal(store.data.size, 0);
});

test('começa com Gabriel e Julia até alguém trocar', async () => {
  const { send } = await setup();
  assert.deepEqual((await send('GET', '/api/state')).body.names, { a: 'Gabriel', b: 'Julia' });
  await send('PUT', '/api/names', { a: 'Gabi', b: 'Ju' });
  assert.deepEqual((await send('GET', '/api/state')).body.names, { a: 'Gabi', b: 'Ju' });
});

test('nomes: arruma espaços, limita tamanho e exige os dois', async () => {
  const { send } = await setup();
  assert.equal((await send('PUT', '/api/names', { a: 'Eu', b: '  ' })).status, 400);
  const ok = await send('PUT', '/api/names', { a: '  Meu   amor ', b: 'x'.repeat(50) });
  assert.deepEqual(ok.body.names, { a: 'Meu amor', b: 'x'.repeat(20) });
});

test('erros demais travam a entrada até a próxima janela, sem derrubar quem já entrou', async () => {
  const { store, send } = await setup();
  let time = 0;
  const attempt = async (guess) => (await login(call('POST', '/api/login', { password: guess }), { store, password, now: () => time })).status;
  for (let i = 0; i < LOGIN_MAX_FAILURES; i++) assert.equal(await attempt('x'), 401);
  assert.equal(await attempt(password), 429);
  assert.equal((await send('GET', '/api/state')).status, 200);
  time += 10 * 60 * 1000;
  assert.equal(await attempt(password), 200);
  assert.equal(await attempt('x'), 401);
  assert.equal([...store.data.keys()].filter((k) => k.startsWith('falhas/')).length, 1);
});
