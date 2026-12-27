// Gera os ícones: node scripts/icons.mjs (precisa do Playwright)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const cells = [];
for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
  const fill = { 0: '#6b9bff', 2: '#ffd640', 4: '#6b9bff', 5: '#ffd640', 6: '#ffd640', 7: '#6b9bff' }[y * 3 + x] ?? '#fdfcf8';
  cells.push(`<circle cx="${152 + x * 104}" cy="${152 + y * 104}" r="41" fill="${fill}" stroke="#0c0a1c" stroke-width="12"/>`);
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#1b1464"/>${cells.join('')}</svg>`;
const browser = await chromium.launch();
for (const [name, size] of [['icon-512', 512], ['icon-192', 192], ['apple-touch-icon', 180]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw}</style>${svg}`);
  await page.screenshot({ path: new URL(`../public/${name}.png`, import.meta.url).pathname });
}
await browser.close();
