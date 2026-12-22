// Shows the app in a browser without WebGL and uses the plain grid.
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
while (document.querySelectorAll('.tile').length < 12) await wait(50);
const tiles = [...document.querySelectorAll('.tile')];
document.querySelector('.unit[data-id="rou-stray-cat"]').click();
await wait(40);
tiles[0].click();
await wait(40);
const said = document.querySelector('.note span')?.textContent ?? '';
document.querySelector('.note button')?.click();
await wait(40);
const pass =
  document.querySelector('.no3d') &&
  /already here/.test(said) &&
  tiles[10].getAttribute('aria-label').includes('Stray Cat');
const box = document.createElement('pre');
box.style.cssText =
  'position:fixed;right:0;bottom:0;z-index:9;margin:0;padding:8px;background:#000;color:#fff;white-space:pre-wrap';
box.textContent = `${pass ? 'PASS' : 'FAIL'} works without 3D: ${tiles[10].getAttribute('aria-label')}`;
document.body.append(box);
