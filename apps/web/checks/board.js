// Uses the app the way a player does and checks what it shows. Results appear in a black box; it ends with DONE.
const lines = [];
const box = document.createElement('pre');
box.style.cssText =
  'position:fixed;left:0;top:0;z-index:9;margin:0;padding:8px;background:#000;color:#fff;font:13px/17px sans-serif;white-space:pre-wrap;max-width:720px;pointer-events:none';
const say = () => (box.textContent = lines.join('\n'));
const ok = (name, pass, detail = '') => {
  lines.push(`${pass ? 'PASS' : 'FAIL'} ${name}${pass ? '' : ` :: ${detail}`}`);
  say();
};
const errors = [];
addEventListener('error', (e) => errors.push(e.message));
addEventListener('securitypolicyviolation', (e) => errors.push(`policy ${e.violatedDirective} ${e.blockedURI}`));
addEventListener('unhandledrejection', (e) => errors.push(`promise ${e.reason}`));
const consoleError = console.error;
console.error = (...args) => {
  errors.push(args.join(' '));
  consoleError(...args);
};
Element.prototype.setPointerCapture = () => undefined;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const button = (text, within = document) =>
  [...within.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent).trim() === text);

while (!window.teamdexBoard || $$('.tile').length < 12 || !$$('.tile')[0].style.width) await wait(50);
document.body.append(box);
await wait(900);

const board = window.teamdexBoard;
const { stage, cards } = board;
const surface = board.element;
const tiles = () => $$('.tile');
const tile = (row, col) => tiles()[row * 4 + col];
/** The middle of a tile on screen, a little above the ground so it hits the piece. */
const spot = (row, col, up = 0) => {
  const r = surface.getBoundingClientRect();
  const t = stage.tileBox({ row, col });
  return [r.left + t.left + t.width / 2, r.top + t.top + t.height * (0.62 - up)];
};
const fire = (target, type, [x, y], more = {}) =>
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 7, isPrimary: true, pointerType: 'mouse', button: 0, ...more,
    }),
  ); // prettier-ignore
const drag = async (target, from, to, { end = 'pointerup', steps = 5, during } = {}) => {
  const mover = target === surface ? surface : document.body;
  fire(target, 'pointerdown', from);
  for (let i = 1; i <= steps; i++) {
    fire(mover, 'pointermove', [from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]);
    during?.();
    await wait(8);
  }
  if (end === 'escape') dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  fire(mover, end === 'escape' ? 'pointerup' : end, to);
  await wait(40);
};
/** Clicks, then waits for the page to show the result. */
const click = async (element) => {
  element.click();
  await wait(40);
};
const inList = (id) => $(`.unit[data-id="${id}"]`);
const fromList = async (id, row, col, more) => {
  const b = inList(id);
  b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const r = b.getBoundingClientRect();
  await drag(b, [r.left + r.width / 2, r.top + 24], spot(row, col), more);
};
const type = async (input, value) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await wait(20);
};
const find = (text) => type($('.bar input'), text);
const onBoard = () => [...stage.pieces.keys()];
/** "Front row, column 2: Tyr (Starlight Guardian), acts 3" for a tile. */
const at = (row, col) => tile(row, col).getAttribute('aria-label').split(': ')[1];
const note = () => $('.note span')?.textContent ?? '';

// ---- does each piece really show its own portrait? ----
const small = (image, from, size) => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  c.canvas.width = c.canvas.height = 24;
  c.drawImage(image, from, from, size, size, 0, 0, 24, 24);
  return c.getImageData(0, 0, 24, 24).data;
};
const portraits = new Map();
const portraitOf = async (gameId) => {
  if (!portraits.has(gameId)) {
    const picture = new Image();
    picture.src = `/portraits/${gameId}.png`;
    await picture.decode();
    const c = document.createElement('canvas').getContext('2d');
    c.canvas.width = c.canvas.height = 320;
    c.imageSmoothingQuality = 'high';
    c.drawImage(picture, 12, 12, 296, 296);
    portraits.set(gameId, small(c.canvas, 12, 296));
  }
  return portraits.get(gameId);
};
const units = board.model.units;
const wrong = async (id, as = id) => {
  const piece = stage.pieces.get(id);
  if (!piece) return 'not on the board';
  if (cards.faces.get(id) !== 'portrait') return `shows ${cards.faces.get(id)}`;
  if (piece.texture.image !== cards.get(units.get(id))) return "not its unit's card";
  const [shown, real] = [small(piece.texture.image, 12, 296), await portraitOf(units.get(as).gameId)];
  let difference = 0;
  let count = 0;
  for (let i = 0; i < shown.length; i += 4) {
    if (real[i + 3] <= 240) continue;
    for (let k = 0; k < 3; k++) difference += Math.abs(shown[i + k] - real[i + k]);
    count += 3;
  }
  return count < 60 ? 'nothing to compare' : difference / count > 9 ? 'another picture' : '';
};
const wrongOnes = async () => {
  await wait(150);
  const found = [];
  for (const id of onBoard()) {
    const problem = await wrong(id);
    if (problem) found.push(`${id} ${problem}`);
  }
  return found.join(', ');
};
const portraitsOk = async (name, also = true, detail = '') => {
  const problems = await wrongOnes();
  ok(name, also && problems === '', `${detail} ${problems}`);
};

const TYR = 'tyr-starlight-guardian';
const CAT = 'rou-stray-cat';
const real = [...units.values()].filter((u) => window.PORTRAITS[u.gameId]);
await portraitsOk('the team opens with its portraits', onBoard().length === 5, onBoard().join());
let fooled = 0;
for (const u of real) if (u.id !== TYR && !(await wrong(TYR, u.id))) fooled++;
ok(
  `control: tells Tyr's portrait from the other ${real.length - 1}`,
  real.length === 194 && fooled === 0,
  `${fooled} alike`,
);

// ---- moving pieces ----
await drag(surface, spot(1, 1), spot(0, 3));
ok('drag to an empty tile', at(0, 3).startsWith('Tyr') && at(1, 1) === 'empty', at(0, 3));
ok('the action order stays', at(0, 3).endsWith('acts 5'), at(0, 3));
await wait(500);
await drag(surface, spot(1, 2), spot(2, 2));
ok(
  'drop on a teammate: they trade places',
  at(2, 2).startsWith('Blade') && at(1, 2).startsWith('Rou'),
  `${at(2, 2)} | ${at(1, 2)}`,
);
await wait(500);
await drag(surface, spot(0, 3), spot(0, 0), { end: 'escape' });
ok('Escape cancels a drag', at(0, 3).startsWith('Tyr') && at(0, 0) === 'empty', at(0, 0));
await wait(500);
await drag(surface, spot(0, 3), spot(0, 0), { end: 'pointercancel' });
ok('an interrupted drag changes nothing', at(0, 3).startsWith('Tyr'), at(0, 3));
await wait(500);
const edge = surface.getBoundingClientRect();
await drag(surface, spot(0, 3), [edge.right - 3, edge.top + 3]);
ok('drag off the mat takes the unit off', at(0, 3) === 'empty' && !onBoard().includes(TYR), at(0, 3));
await click(button('Undo'));
await portraitsOk('Undo brings it back', at(0, 3).startsWith('Tyr'), at(0, 3));
for (let i = 0; i < 2; i++) {
  await click(button('Undo'));
  await wait(30);
}
ok(
  'Undo goes back to the start, then stops',
  at(1, 1).startsWith('Tyr') && at(1, 2).startsWith('Blade') && button('Undo').disabled,
  at(1, 1),
);

// ---- Master's case: Rou out, Stray Cat Rou in ----
await wait(500);
await drag(surface, spot(2, 2), [edge.right - 3, edge.top + 3]);
const seen = new Set();
await fromList(CAT, 2, 2, { during: () => stage.pieces.has(CAT) && seen.add(cards.faces.get(CAT)) });
await portraitsOk('Rou out, Stray Cat Rou in: her portrait shows', at(2, 2).startsWith('Rou (Stray Cat)'), at(2, 2));
ok('and nothing else shows while dragging', seen.size > 0 && ![...seen].includes('initials'), [...seen].join());
ok(
  'unknown SP is not called a fit',
  /Can't check turn 1 yet/.test($('.verdict').textContent),
  $('.verdict').textContent,
);
await click(button('Undo'));
await click(button('Undo'));
await wait(400);

// ---- rules ----
await fromList('darian-prophetic-dream', 0, 0);
ok('a sixth unit is refused, with the reason', at(0, 0) === 'empty' && /team is full/.test(note()), note());
ok('a refused piece leaves the board', !onBoard().includes('darian-prophetic-dream'));
await fromList(CAT, 0, 0);
ok('a second Rou is refused', /already here as Red Riding Hood/.test(note()), note());
await click(button('Swap to Stray Cat'));
await portraitsOk('the Swap button changes her costume', at(2, 2).startsWith('Rou (Stray Cat)'), at(2, 2));
await click(button('Undo'));
await fromList('darian-prophetic-dream', 1, 1);
await portraitsOk(
  'dropped on a teammate from the list: takes the place',
  at(1, 1) === 'Darian (Prophetic Dream), acts 5',
  at(1, 1),
);
await click(button('Undo'));
await wait(400);

// ---- taps and keys ----
await click(inList(CAT));
ok('a tap right after a drag still counts once it is over', /Pick a tile for Rou/.test(note()), note());
await click(inList(CAT));
await wait(20);
ok('a second tap puts it back down', note() === '', note());
tile(1, 1).focus();
await click(tile(1, 1));
await wait(20);
// A page inside a frame cannot always take the focus, so this counts the request.
let asked = 0;
tile(0, 1).focus = () => asked++;
tile(1, 1).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
const moved = asked === 1;
await click(tile(1, 0));
await wait(20);
ok(
  'pick up and put down with buttons',
  at(1, 0).startsWith('Tyr') && moved,
  `${at(1, 0)} ${document.activeElement?.className}`,
);
tile(1, 0).dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
await wait(20);
ok('Delete takes a unit off', at(1, 0) === 'empty', at(1, 0));
dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
await wait(20);
ok('Ctrl+Z undoes', at(1, 1).startsWith('Tyr'), at(1, 1));

// ---- the panel ----
ok('says 3 SP short', /3 SP short/.test($('.verdict').textContent), $('.verdict').textContent);
await click(button('Hold Tyr until turn 3'));
await portraitsOk(
  'holding Tyr makes turn 1 fit',
  /Turn 1 fits/.test($('.verdict').textContent) && at(1, 1).endsWith('waits until turn 3'),
  at(1, 1),
);
await click(button('Act on turn 1'));
await wait(20);
await click(button('Tyr acts earlier'));
await wait(20);
ok('the order buttons work', at(1, 1).endsWith('acts 4'), at(1, 1));
await click($$('.buffs button')[0]);
await wait(400);
ok(
  'a buff lifts who gives it',
  [...stage.pieces.values()].some((p) => p.toLift > 0.3),
);
await click($$('.buffs button')[0]);

// ---- looks ----
await click(button('Flat'));
await wait(700);
await portraitsOk('Flat view');
await click(button('Desk'));
await wait(700);
for (let i = 0; i < 2; i++) {
  const before = document.documentElement.dataset.theme;
  await click($('.top button'));
  const now = document.documentElement.dataset.theme;
  await portraitsOk(`${now} theme`, now !== before);
}

// ---- teams and saving ----
await click(button('New'));
await wait(60);
ok(
  'a new team starts empty',
  onBoard().length === 0 && /Nobody on the mat/.test($('.verdict').textContent),
  onBoard().join(),
);
await click(button('Rename'));
await wait(20);
await type($('input.team-name'), 'Magic');
await click(button('Save name'));
await wait(20);
await fromList(CAT, 1, 1);
ok('a team of one', at(1, 1).startsWith('Rou (Stray Cat)'), at(1, 1));
const select = $('select.team-name');
Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, 'nuke');
select.dispatchEvent(new Event('change', { bubbles: true }));
await portraitsOk('switching teams shows the other one', onBoard().length === 5, onBoard().join());
await wait(500);
const saved = window.saves.at(-1);
ok(
  'everything is saved',
  saved?.teams.map((t) => `${t.name} ${t.slots.length}`).join() === 'Physical nuke 5,Magic 1' &&
    $('.status').textContent === 'Saved',
  JSON.stringify(saved?.teams.map((t) => t.name)) + $('.status').textContent,
);
window.savingWorks = false;
await click(button('Delete'));
await wait(600);
ok('says so when saving fails', /Not saved/.test($('.status').textContent), $('.status').textContent);
window.savingWorks = true;
await wait(3300);
ok(
  'and saves once it can',
  $('.status').textContent === 'Saved' && window.saves.at(-1).teams.length === 1,
  $('.status').textContent,
);
await click(button('Undo'));
await wait(60);
ok('Undo brings a deleted team back', $$('select.team-name option').length === 2);

// ---- every unit ----
await click(button(`All ${units.size}`));
await wait(60);
ok(
  'lists 40 at a time',
  $$('.unit').length === 40 && /155 more/.test($('.units').textContent),
  `${$$('.unit').length}`,
);
await find('pool party');
ok('search finds all five Pool Party costumes', $$('.unit').length === 5, `${$$('.unit').length}`);
await find('999901');
await find('new costume 01');
const fresh = $('.unit')?.dataset.id;
await click(button('New'));
await wait(60);
await fromList(fresh, 1, 1);
await wait(200);
ok(
  'a portrait nobody knows gets a piece; a broken picture shows initials',
  fresh === 'game-999901' && cards.faces.get(fresh) === 'initials',
  `${fresh} ${cards.faces.get(fresh)}`,
);
await click(button('Undo'));
await wait(20);

const bad = [];
let done = 0;
const progress = lines.push('') - 1;
for (const unit of real) {
  await find(`${unit.character} ${unit.costume}`);
  if (!inList(unit.id)) {
    bad.push(`${unit.id} not listed`);
    continue;
  }
  if (done % 2 === 0) await fromList(unit.id, 1, 1, { steps: 3 });
  else {
    await wait(310);
    await click(inList(unit.id));
    await wait(10);
    await click(tile(1, 1));
  }
  let problem = '';
  for (let i = 0; i < 20; i++) {
    await wait(15);
    problem = (await wrong(unit.id)) || (at(1, 1).startsWith(unit.name) ? '' : `tile says ${at(1, 1)}`);
    if (!problem) break;
  }
  if (problem) bad.push(`${unit.id} ${problem}`);
  await click(button('Undo'));
  await wait(5);
  done++;
  lines[progress] = `... ${done}`;
  if (done % 10 === 0) say();
}
lines.splice(progress, 1);
ok(
  `every unit shows its own portrait: ${done} of 194`,
  done === 194 && bad.length === 0,
  `${bad.slice(0, 5).join(' | ')} (${bad.length})`,
);

// ---- the page itself ----
await find('');
ok(
  'no sideways scrolling',
  document.documentElement.scrollWidth <= innerWidth,
  `${document.documentElement.scrollWidth} > ${innerWidth}`,
);
const tight = $$('button, input, select').filter((e) => e.offsetParent && (e.offsetHeight < 38 || e.offsetWidth < 36));
ok(
  'buttons are big enough',
  tight.length === 0,
  tight.map((e) => `${e.textContent} ${e.offsetWidth}x${e.offsetHeight}`).join(' | '),
);
const nameless = $$('button, input, select').filter((e) => !(e.getAttribute('aria-label') ?? e.textContent).trim());
ok('every control has a name', nameless.length === 0, nameless.map((e) => e.className).join());
ok('no errors', errors.length === 0, errors.slice(0, 3).join(' | '));
lines.push('DONE');
say();
