import { isWeb } from '../edition.ts';
import { skillSources } from '@teamdex/game-brown-dust-2';
import { useEffect, useState } from 'react';
import { loadDay, loadDays } from '../api.ts';
import { useTeamdex } from '../context.ts';
import { play, setVolume } from '../desk/sound.ts';
import { ACCENTS, anySaveSchema, type Desk } from '../save.ts';
import { saveFile } from '../save-file.ts';
import { NewPictures } from '../ui/NewPictures.tsx';
import { fitSave } from '../units.ts';

interface PickProps<T extends string> {
  readonly label: string;
  readonly value: T;
  readonly options: readonly (readonly [T, string])[];
  readonly onPick: (value: T) => void;
}
function Pick<T extends string>({ label, value, options, onPick }: PickProps<T>) {
  return (
    <div className="setting">
      <span>{label}</span>
      <div className="choice" role="group" aria-label={label}>
        {options.map(([id, name]) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === value}
            onClick={() => {
              onPick(id);
            }}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
const NAMES: Readonly<Record<(typeof ACCENTS)[number], string>> = {
  auto: 'From the cartridge',
  fire: 'Fire',
  water: 'Water',
  wind: 'Wind',
  light: 'Light',
  dark: 'Dark',
  steel: 'Steel',
};

export function Settings() {
  const { save, units, dispatch } = useTeamdex();
  const { desk } = save;
  const [problem, setProblem] = useState<string | null>(null);
  const set = (part: Partial<Desk>) => {
    dispatch({ type: 'desk', part });
  };

  const download = () => {
    const day = new Date().toISOString().slice(0, 10);
    saveFile(new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' }), `teamdex-backup-${day}.json`);
  };
  const [days, setDays] = useState<readonly string[]>([]);
  useEffect(() => {
    // Without the list he still has the copies he made himself.
    loadDays()
      .then(setDays)
      .catch(() => undefined);
  }, []);
  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > 8 * 1024 * 1024) throw new Error('Too big for a backup.');
      const read = anySaveSchema.parse(JSON.parse(await file.text()));
      dispatch({ type: 'load', save: fitSave(read, units).save });
      setProblem(null);
    } catch {
      setProblem(`${file.name} is not a teamdex backup. Nothing was changed.`);
    }
  };

  return (
    <div className="app settings">
      <h3>Look</h3>
      <Pick
        label="Labels"
        value={desk.labels ?? 'paper'}
        options={[
          ['paper', 'Paper'],
          ['ink', 'Dark'],
          ['system', 'Same as Windows'],
        ]}
        onPick={(labels) => {
          set({ labels });
        }}
      />
      <div className="setting">
        <span>Colour</span>
        <div className="swatches" role="group" aria-label="Colour">
          {ACCENTS.map((a) => (
            <button
              key={a}
              type="button"
              className="swatch"
              data-colour={a}
              aria-pressed={desk.accent === a}
              onClick={() => {
                set({ accent: a });
              }}
            >
              {NAMES[a]}
            </button>
          ))}
        </div>
      </div>
      <Pick
        label="Windows"
        value={desk.glass === false ? 'solid' : 'glass'}
        options={[
          ['glass', 'Glass'],
          ['solid', 'Solid'],
        ]}
        onPick={(style) => {
          set({ glass: style === 'glass' });
        }}
      />
      <Pick
        label="Battle, damage and SP count with"
        value={desk.levels ?? 'mine'}
        options={[
          ['mine', 'My levels'],
          ['full', 'Everyone +5'],
        ]}
        onPick={(levels) => {
          set({ levels });
        }}
      />
      <Pick
        label="3D home"
        value={desk.scene}
        options={[
          ['full', 'Moving'],
          ['calm', 'Still'],
          ['off', 'Off'],
        ]}
        onPick={(scene) => {
          set({ scene });
        }}
      />
      <h3>Sound and clock</h3>
      <label className="setting">
        <span>Volume</span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={desk.volume}
          onChange={(e) => {
            const volume = Number(e.target.value);
            set({ volume });
            setVolume(volume);
          }}
          onPointerUp={() => {
            play('good');
          }}
        />
      </label>
      <Pick
        label="Clock"
        value={desk.clock24 ? 'yes' : 'no'}
        options={[
          ['no', '1:30 PM'],
          ['yes', '13:30'],
        ]}
        onPick={(v) => {
          set({ clock24: v === 'yes' });
        }}
      />
      <label className="setting">
        <span>
          New game day at
          <small>In your own time. Change it if the game resets at another hour.</small>
        </span>
        <select
          value={desk.resetHour}
          onChange={(e) => {
            set({ resetHour: Number(e.target.value) });
          }}
        >
          {Array.from({ length: 24 }, (_, hour) => (
            <option key={hour} value={hour}>
              {new Date(Date.UTC(2026, 0, 1, hour)).toLocaleTimeString(undefined, {
                hour: 'numeric',
                minute: '2-digit',
                hour12: !desk.clock24,
              })}
            </option>
          ))}
        </select>
      </label>
      {!isWeb && (
        <>
          <h3>Game pictures</h3>
          <NewPictures />
        </>
      )}
      <h3>Backup</h3>
      <p>
        {isWeb
          ? 'Your teams are only in this browser, and nobody else can see them. Clearing its data deletes them, and some browsers do that by themselves after a while, so save a copy now and then. That file also takes them to another browser.'
          : 'Everything is in one file, teamdex-save.json, beside the teamdex folder.'}
      </p>
      <div className="row">
        <button type="button" onClick={download}>
          Save a copy
        </button>
        <label className="button">
          Load a copy
          <input
            type="file"
            accept="application/json,.json"
            className="unseen"
            onChange={(e) => {
              void upload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
      </div>
      {days.length > 0 && (
        <label className="setting">
          <span>
            Go back to an earlier day
            <small>
              teamdex keeps your save as every day began, for{' '}
              {isWeb ? 'the last 14 days you changed something' : '60 days'}.
            </small>
          </span>
          <select
            value=""
            onChange={(e) => {
              void loadDay(e.target.value)
                .then((old) => {
                  dispatch({ type: 'load', save: fitSave(old, units).save });
                  setProblem(null);
                })
                .catch(() => {
                  setProblem('That day could not be read. Nothing was changed.');
                });
            }}
          >
            <option value="">Pick a day</option>
            {days.map((day) => (
              <option key={day} value={day}>
                {new Date(`${day}T12:00`).toLocaleDateString(undefined, { dateStyle: 'medium' })}
              </option>
            ))}
          </select>
        </label>
      )}
      <p className="muted">Loading replaces everything that is here now. Undo brings it back.</p>
      {problem !== null && (
        <p className="bad" role="alert">
          {problem}
        </p>
      )}
      <h3>About</h3>
      <p>
        teamdex is an unofficial fan project{isWeb ? '' : ' for one player'}. Brown Dust 2 and its art belong to NEOWIZ
        and GAMFS N.{isWeb && ' None of it is used here: every picture is our own drawing.'} The costume list comes from
        the{' '}
        <a href="https://browndust2.miraheze.org/" target="_blank" rel="noreferrer">
          Brown Dust 2 Wiki
        </a>{' '}
        (CC BY-SA 4.0), SP and cooldowns from{' '}
        <a href="https://www.gamekee.com/zsca2/" target="_blank" rel="noreferrer">
          GameKee
        </a>
        , skills and teams from{' '}
        {skillSources.map((s, i) => (
          <span key={s.url}>
            {i > 0 && ' and '}
            <a href={s.url} target="_blank" rel="noreferrer">
              {s.title.split(/[,(]/)[0]?.trim()}
            </a>
          </span>
        ))}
        .
      </p>
    </div>
  );
}
