// Baut aus dist/ eine einzige HTML-Datei (dist-single/index.html), z. B. zum Teilen.
const fs = require('fs');
const path = require('path');
const dist = path.join(__dirname, '..', 'dist');
let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)"[^>]*>/, (_, f) => `<style>${fs.readFileSync(path.join(dist, f), 'utf8')}</style>`);
html = html.replace(/<script type="module"[^>]*src="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>/, (_, f) => `<script type="module">${fs.readFileSync(path.join(dist, f), 'utf8').replace(/<\/script/g, '<\\/script')}</script>`);
fs.mkdirSync(path.join(__dirname, '..', 'dist-single'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '..', 'dist-single', 'index.html'), html);
console.log('dist-single/index.html', (html.length / 1024).toFixed(0) + ' kB');
