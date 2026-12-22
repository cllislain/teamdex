// Stands in for the local server, inside the checks page only.
window.saves = [];
if (window.CHECK === 'no-3d.js') {
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    return /webgl/.test(kind) ? null : getContext.call(this, kind, ...rest);
  };
}
window.savingWorks = true;
const slot = (unitId, row, col) => ({ unitId, row, col });
window.STARTING_SAVE = {
  version: 1,
  theme: window.THEME ?? 'light',
  owned: [
    'liberta-dark-saintess',
    'rou-red-riding-hood',
    'teresse-beachside-angel',
    'blade-young-lady',
    'tyr-starlight-guardian',
    'darian-prophetic-dream',
    'helena-b-rank-idol',
    'diana-adventurer-of-the-unknown',
    'rou-stray-cat',
    'levia-track-and-field-captain',
  ],
  teams: [
    {
      id: 'nuke',
      name: 'Physical nuke',
      slots: [
        slot('liberta-dark-saintess', 2, 1),
        slot('rou-red-riding-hood', 2, 2),
        slot('teresse-beachside-angel', 0, 1),
        slot('blade-young-lady', 1, 2),
        slot('tyr-starlight-guardian', 1, 1),
      ],
      held: [],
    },
  ],
  currentId: 'nuke',
};
const realFetch = window.fetch;
window.fetch = async (address, options) => {
  if (address === '/api/start') {
    return Response.json({ save: window.STARTING_SAVE, portraits: [...Object.keys(window.PORTRAITS), '999901'] });
  }
  if (address === '/api/save') {
    if (window.savingWorks) window.saves.push(JSON.parse(options.body));
    return new Response(null, { status: window.savingWorks ? 204 : 500 });
  }
  return realFetch(address, options);
};
// 999901 is a portrait whose file is broken, so its initials have to show.
const source = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
const redirect = (address) => {
  const id = /^\/portraits\/(\d{6})\.png$/.exec(address)?.[1];
  return id ? `data:image/png;base64,${window.PORTRAITS[id] ?? 'AAAA'}` : address;
};
Object.defineProperty(HTMLImageElement.prototype, 'src', {
  ...source,
  set(address) {
    source.set.call(this, redirect(address));
  },
});
const setAttribute = Element.prototype.setAttribute;
Element.prototype.setAttribute = function (name, value) {
  setAttribute.call(this, name, this instanceof HTMLImageElement && name === 'src' ? redirect(String(value)) : value);
};
