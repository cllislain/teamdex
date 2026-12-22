// Makes one self-contained page that runs the built app with a pretend server and then checks it. No browser driver needed.
//   npm run build:checks -w @teamdex/web
//   node apps/web/checks/make-page.js <portrait folder> <out.html> [board.js | look.js | no-3d.js] [WIDTHxHEIGHT[:theme] ...]
// The page holds the game's portraits: keep it out of the repo and delete it after looking.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const [portraitFolder, out, script = 'board.js', ...sizes] = process.argv.slice(2);
const here = import.meta.dirname;
const dist = join(here, '..', 'dist', 'checks');
const base64 = (path) => readFileSync(path).toString('base64');
const safe = (js) => js.replaceAll('</script', '<\\/script');

const portraits = {};
for (const file of readdirSync(portraitFolder)) {
  const id = /char(\d{6})(?:_\d+)?\.png$/.exec(file)?.[1];
  if (id && Number(id.slice(4)) < 90 && !/^(05|7)/.test(id)) portraits[id] = base64(join(portraitFolder, file));
}
const assets = readdirSync(join(dist, 'assets'));
const read = (end) =>
  readFileSync(
    join(
      dist,
      'assets',
      assets.find((f) => f.endsWith(end)),
    ),
    'utf8',
  );
const css = read('.css').replace(/url\(\/assets\/([^)]+)\)/g, (_, file) =>
  extname(file) === '.woff2' ? `url(data:font/woff2;base64,${base64(join(dist, 'assets', file))})` : 'url(data:,)',
);
const pretend = readFileSync(join(here, 'pretend-server.js'), 'utf8');
const check = readFileSync(join(here, script), 'utf8');

// The server's policy, except that this page has to carry its own files. A nonce stands for 'self'.
const policy =
  "default-src 'none'; script-src 'nonce-n'; style-src 'nonce-n'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'";
const page = (theme) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="content-security-policy" content="${policy}">
<meta name="viewport" content="width=device-width,initial-scale=1"><style nonce="n">${css}</style></head><body><div id="root"></div>
<script nonce="n">window.PORTRAITS = top.PORTRAITS ?? window.PORTRAITS; window.THEME = ${JSON.stringify(theme ?? null)}; window.CHECK = ${JSON.stringify(script)};${safe(pretend)}</script>
<script nonce="n" type="module">${safe(read('.js'))}</script><script nonce="n" type="module">${safe(check)}</script></body></html>`;

const data = `<script nonce="n">window.PORTRAITS = ${JSON.stringify(portraits)}</script>`;
if (sizes.length === 0) {
  writeFileSync(
    out,
    page().replace('<head>', () => `<head>${data}`),
  );
} else {
  const frames = sizes.map((size) => {
    const [, w, h, theme, zoom = '1'] = /^(\d+)x(\d+)(?::(\w+))?(?:@([\d.]+))?$/.exec(size);
    return { w: Number(w), h: Number(h), zoom: Number(zoom), html: Buffer.from(page(theme)).toString('base64') };
  });
  writeFileSync(
    out,
    `<!doctype html><meta charset="utf-8">${data}<style>body{margin:0;display:flex;flex-wrap:wrap;gap:6px;background:#777}
div{overflow:hidden}iframe{border:0;transform-origin:0 0}</style>${frames
      .map(
        ({ w, h, zoom }) =>
          `<div style="width:${w * zoom}px;height:${h * zoom}px"><iframe style="width:${w}px;height:${h}px;transform:scale(${zoom})"></iframe></div>`,
      )
      .join('')}<script>const pages=${JSON.stringify(frames.map((f) => f.html))};
document.querySelectorAll('iframe').forEach((f,i)=>{f.srcdoc=new TextDecoder().decode(Uint8Array.from(atob(pages[i]),c=>c.charCodeAt(0)))})</script>`,
  );
}
console.log(`${Object.keys(portraits).length} portraits, ${sizes.length || 1} page(s)`);
