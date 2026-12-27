// Imita o pedaço do Netlify Blobs que o app usa, para testes e uso local.
export function memoryStore() {
  const data = new Map();
  return {
    data,
    async get(key, { type } = {}) {
      const value = data.get(key) ?? null;
      return value !== null && type === 'json' ? JSON.parse(value) : value;
    },
    async set(key, value) { data.set(key, value); },
    async setJSON(key, value) { data.set(key, JSON.stringify(value)); },
    async delete(key) { data.delete(key); },
    async list({ prefix = '' } = {}) {
      return { blobs: [...data.keys()].filter((k) => k.startsWith(prefix)).sort().map((key) => ({ key })), directories: [] };
    },
  };
}
