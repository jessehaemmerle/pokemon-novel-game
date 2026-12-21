// Schreibt die Grafik-Assets nach public/assets/. Aufruf: `npm run bake` (Dev-Server muss laufen).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
(async () => {
  const out = path.join(__dirname, '..', 'public', 'assets');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto((process.env.BAKE_URL || 'http://localhost:5173') + '/tools/bake.html');
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
  const baked = await page.evaluate(() => window.__baked);
  await browser.close();
  fs.rmSync(out, { recursive: true, force: true });
  const write = (rel, dataUrl) => {
    const file = path.join(out, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
  };
  const manifest = { images: {}, creatures: { file: 'creatures.png', cell: baked.creatures.cell, cols: baked.creatures.cols, index: baked.creatures.index } };
  for (const [key, url] of Object.entries(baked.images)) {
    write(key + '.png', url);
    manifest.images[key] = key + '.png';
  }
  write('creatures.png', baked.creatures.png);
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest));
  console.log(`${Object.keys(baked.images).length} Dateien + Kreaturen-Atlas (${Object.keys(baked.creatures.index).length} Arten) nach public/assets geschrieben`);
})().catch((e) => { console.error(e); process.exit(1); });
