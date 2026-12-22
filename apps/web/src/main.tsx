import './no-eval.ts';
import '@fontsource/zen-maru-gothic/latin-500.css';
import '@fontsource/zen-maru-gothic/latin-700.css';
import '@fontsource/zen-maru-gothic/latin-900.css';
import { createRoot } from 'react-dom/client';
import { loadStart } from './api.ts';
import { App } from './App.tsx';
import { emptySave } from './save.ts';
import './styles.css';
import { buildUnits, fitSave, savedUnitIds } from './units.ts';

const root = createRoot(document.getElementById('root') ?? document.body);

try {
  const fonts = ['700 20px', '900 20px'].map((size) => document.fonts.load(`${size} "Zen Maru Gothic"`));
  // The board writes on canvases, so the fonts have to be there first. Without them it uses the system's.
  const [start] = await Promise.all([loadStart(), Promise.allSettled(fonts)]);
  const saved = start.save ?? emptySave();
  const units = buildUnits(start.portraits, savedUnitIds(saved));
  const { save, lost } = fitSave(saved, units);
  root.render(<App save={save} units={units} lost={lost} />);
} catch (error) {
  console.error(error);
  root.render(
    <main className="stopped">
      <h1>teamdex could not open your teams</h1>
      <p>
        Your save file was not changed. It is called teamdex-save.json and sits beside the repo folder, with the version
        before it in teamdex-save.json.bak. Put the .bak file in its place, then reload this page.
      </p>
      <button
        type="button"
        className="btn"
        onClick={() => {
          location.reload();
        }}
      >
        Reload
      </button>
    </main>,
  );
}
