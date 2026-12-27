// Regras do desafio, usadas tanto pelo app quanto pelo servidor.
export const PEOPLE = ['a', 'b']; // a = cartela azul, b = cartela amarela
export const DEFAULT_NAMES = { a: 'Gabriel', b: 'Julia' };
export const LAST_NUMBER = 200;
export const GOAL_EACH = (LAST_NUMBER * (LAST_NUMBER + 1)) / 2; // 20.100
export const GOAL_TOTAL = GOAL_EACH * PEOPLE.length; // 40.200

export const isPerson = (who) => PEOPLE.includes(who);
export const isNumber = (n) => Number.isInteger(n) && n >= 1 && n <= LAST_NUMBER;

export const sum = (marks) => Object.keys(marks).reduce((total, n) => total + Number(n), 0);

// Quem está na frente: 'a', 'b' ou null no empate.
export function leader(marks) {
  const a = sum(marks.a);
  const b = sum(marks.b);
  if (a === b) return null;
  return a > b ? 'a' : 'b';
}

export function history(marks) {
  return PEOPLE.flatMap((who) =>
    Object.entries(marks[who]).map(([n, at]) => ({ who, n: Number(n), at })),
  ).sort((x, y) => y.at - x.at || y.n - x.n);
}
