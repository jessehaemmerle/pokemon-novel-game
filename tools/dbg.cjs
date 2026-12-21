const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => console.log('[c]', m.text()));
  await page.goto('http://localhost:5173/');
  await page.waitForFunction(() => window.__game && window.__game.game.frames > 3);
  const r = await page.evaluate(() => {
    const g = window.__game.game;
    const out = [];
    g.view.group.traverse((o) => {
      if (o.isMesh && o.material && o.material.transparent && o.material.opacity < 1) {
        const m = o.material;
        const img = m.map && m.map.image;
        let px = null;
        if (img && img.getContext) px = Array.from(img.getContext('2d').getImageData(3, 3, 1, 1).data);
        out.push({ hasMap: !!m.map, w: img && img.width, px, color: m.color.getHexString(), verts: o.geometry.attributes.position.count, uv: Array.from(o.geometry.attributes.uv.array.slice(0, 12)), fog: m.fog, blending: m.blending });
      }
    });
    return out;
  });
  console.log(JSON.stringify(r));
  await browser.close();
})();
