// Spiel-Treiber für automatisierte Tests: node tools/play.cjs <szenario>
const { chromium } = require('playwright');
const scenario = process.argv[2] || 'title';
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('[console.error]', m.text()); } });
  page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message, e.stack?.split('\n').slice(0, 4).join(' | ')); });
  await page.goto('http://localhost:5173/');
  await page.waitForFunction(() => window.__game && window.__game.game.frames > 3, null, { timeout: 60000 });
  const shot = async (name) => { await page.screenshot({ path: `tools/out/${name}.png` }); };
  const press = async (key, ms = 60) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); await page.waitForTimeout(40); };
  const wait = (ms) => page.waitForTimeout(ms);
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const ctx = { page, shot, press, wait, ev, errors };
  await require('./scenarios.cjs')[scenario](ctx);
  console.log('errors:', errors.length);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
