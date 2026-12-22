import './no-eval.ts';
import { createRoot } from 'react-dom/client';
import { loadStart } from './api.ts';
import { App } from './App.tsx';
import { emptySave } from './save.ts';
import './styles.css';
import { buildUnits, fitSave, savedUnitIds } from './units.ts';

const root = createRoot(document.getElementById('root') ?? document.body);

try {
  const { save: saved, pictures } = await loadStart();
  const kept = saved ?? emptySave();
  const units = buildUnits(pictures, savedUnitIds(kept));
  const { save, lost } = fitSave(kept, units);
  root.render(<App save={save} units={units} pictures={pictures} lost={lost} />);
} catch (error) {
  console.error(error);
  root.render(
    <main>
      <h1>teamdex could not open your teams</h1>
      <p>
        Your save file was not changed. It is called teamdex-save.json and sits beside the repo folder, with the version
        before it in teamdex-save.json.bak. Put the .bak file in its place, then reload this page.
      </p>
      <button
        type="button"
        onClick={() => {
          location.reload();
        }}
      >
        Reload
      </button>
    </main>,
  );
}
