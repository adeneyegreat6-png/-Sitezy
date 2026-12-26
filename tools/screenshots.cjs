// Takes fresh screenshots of the demo site and of the home page.
// Usage: node tools/screenshots.cjs <output-folder-for-previews>
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'site');
const out = process.argv[2] || '.';
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };

const server = http.createServer((req, res) => {
  let file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (req.url.endsWith('/')) file = path.join(file, 'index.html');
  fs.readFile(file, (err, data) => {
    res.writeHead(err ? 404 : 200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(err ? 'Not found' : data);
  });
});

server.listen(0, async () => {
  const base = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  async function shoot(url, viewport, scale, file, fullPage) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: scale });
    const problems = [];
    page.on('response', r => { if (r.status() >= 400) problems.push(r.url()); });
    await page.goto(base + url, { waitUntil: 'networkidle' });
    if (fullPage) await page.evaluate(async () => {
      const imgs = [...document.images];
      imgs.forEach(i => (i.loading = 'eager'));
      await Promise.all(imgs.map(i => i.decode()));
    });
    await page.screenshot({ path: file, fullPage });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    console.log(path.basename(file), 'sideways overflow:', overflow, 'missing files:', problems);
    await page.close();
  }
  await shoot('demo/ironside/', { width: 390, height: 750 }, 2, path.join(root, 'images/ironside-phone.png'));
  await shoot('demo/ironside/', { width: 1280, height: 800 }, 1.25, path.join(root, 'images/ironside-desktop.png'));
  await shoot('', { width: 390, height: 844 }, 2, path.join(out, 'home-phone.png'), true);
  await shoot('', { width: 1366, height: 850 }, 1, path.join(out, 'home-desktop.png'), true);
  await shoot('', { width: 390, height: 844 }, 2, path.join(out, 'home-phone-first-screen.png'));
  await shoot('', { width: 320, height: 640 }, 1, path.join(out, 'home-320.png'), true);
  await browser.close();
  server.close();
});
