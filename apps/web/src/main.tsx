import '@teamdex/core';
import '@fontsource-variable/reddit-sans/wght.css';
import '@fontsource/dela-gothic-one/latin-400.css';
import { createRoot } from 'react-dom/client';
import { loadStart } from './api.ts';
import { App } from './App.tsx';
import { emptySave } from './save.ts';
import './styles.css';
import { isWeb } from './edition.ts';
import { NEWS } from './news.ts';
import { buildUnits, fitSave, savedUnitIds } from './units.ts';

const root = createRoot(document.getElementById('root') ?? document.body);

try {
  const { save: saved, pictures } = await loadStart();
  const kept = saved ?? emptySave();
  // Whoever starts today has not missed anything.
  if (!saved) kept.desk.seen = NEWS.id;
  const units = buildUnits(pictures, savedUnitIds(kept));
  const { save, lost } = fitSave(kept, units);
  root.render(<App save={save} units={units} pictures={pictures} lost={lost} />);
} catch (error) {
  console.error(error);
  root.render(
    <main className="stopped">
      <h1>teamdex could not open your teams</h1>
      {isWeb ? (
        <p>
          It keeps them in this browser, and the browser would not let it read them. Private windows and blocked site
          data do that. Nothing was changed.
        </p>
      ) : (
        <>
          <p>
            Did teamdex just get an update? Then close its black window, start it again and reload this page. That is
            all it needs.
          </p>
          <p>
            Your save file was not changed. It is called teamdex-save.json and sits beside the repo folder, with the
            version before it in teamdex-save.json.bak. Put the .bak file in its place, then reload this page.
          </p>
        </>
      )}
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
