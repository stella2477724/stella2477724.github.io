// Рендер rich-плиток: каждый rich-src/<slug>.html → rich/<slug>/<id>.jpg для элементов с классом .shot.
// Рендерит только страницы, у которых нет готовых картинок или они старее html (по полю data-ver).
const { chromium } = require('./node_modules/playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const dir = path.join(__dirname);
  const pages = fs.readdirSync(dir).filter(f => f.endsWith('.html'));
  const browser = await chromium.launch();
  for (const f of pages) {
    const slug = f.replace(/\.html$/, '');
    const html = fs.readFileSync(path.join(dir, f), 'utf8');
    const ver = (html.match(/data-ver="([^"]+)"/) || [])[1] || 'v1';
    const out = path.join(__dirname, '..', 'rich', slug, ver);
    if (fs.existsSync(path.join(out, 'done.txt'))) continue;
    fs.mkdirSync(out, { recursive: true });
    const pg = await browser.newPage({ viewport: { width: 1800, height: 1200 }, deviceScaleFactor: 1 });
    await pg.goto('file://' + path.join(dir, f), { waitUntil: 'networkidle', timeout: 120000 });
    await pg.evaluate(() => document.fonts.ready);
    const ids = await pg.$$eval('.shot', els => els.map(e => e.id));
    const bad = await pg.$$eval('img', im => im.filter(i => !i.complete || !i.naturalWidth).map(i => i.src));
    for (const id of ids) {
      await pg.locator('#' + id).screenshot({ path: path.join(out, id + '.jpg'), type: 'jpeg', quality: 88 });
    }
    fs.writeFileSync(path.join(out, 'done.txt'), JSON.stringify({ ids, bad }, null, 1));
    console.log(slug, ver, ids.length, 'bad images:', bad.length);
    await pg.close();
  }
  await browser.close();
})();
