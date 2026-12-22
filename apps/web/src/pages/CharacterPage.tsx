import { DAMAGE, ELEMENTS, LEVELS, ROLES, type CostumeNumbers } from '@teamdex/game-brown-dust-2';
import type { Dispatch } from 'react';
import { go, Link, setQuery, useAddress } from '../router.tsx';
import type { Save } from '../save.ts';
import type { Action } from '../state.ts';
import { GearEditor } from '../ui/GearEditor.tsx';
import { LevelSelect } from '../ui/LevelSelect.tsx';
import { ElementIcon, Picture, Portrait, Stars } from '../ui/Picture.tsx';
import type { Character, Unit } from '../units.ts';

interface Props {
  readonly character: Character;
  readonly save: Save;
  readonly dispatch: Dispatch<Action>;
}

const wikiPage = (name: string) =>
  `https://browndust2.miraheze.org/wiki/${encodeURIComponent(name.replaceAll(' ', '_'))}`;

/** SP and cooldown at every level, with the owner's own level marked. */
function LevelTable({ numbers, level }: { numbers: CostumeNumbers; level: number | undefined }) {
  const mark = (i: number) => (i === level ? 'now' : undefined);
  return (
    <div className="scroll-x">
      <table className="levels">
        <thead>
          <tr>
            <th scope="col">Level</th>
            {LEVELS.map((name, i) => (
              <th key={name} scope="col" className={mark(i)}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(['sp', 'cooldown'] as const).map((row) => (
            <tr key={row}>
              <th scope="row">{row === 'sp' ? 'SP' : 'Cooldown'}</th>
              {numbers[row].map((value, i) => (
                <td key={LEVELS[i]} className={mark(i)}>
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Skill({ unit }: { unit: Unit }) {
  if (!unit.kit) {
    return (
      <p className="muted">
        The skill text is not in teamdex yet.{' '}
        <a href={wikiPage(unit.character)} target="_blank" rel="noreferrer">
          Read it on the wiki
        </a>
      </p>
    );
  }
  return (
    <>
      <ul className="lines">
        {unit.kit.does.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="muted">Numbers at +{unit.kit.level}.</p>
    </>
  );
}

function Costume({ unit, save, dispatch }: { unit: Unit; save: Save; dispatch: Dispatch<Action> }) {
  const teams = save.teams.filter((t) => t.slots.some((s) => s.unitId === unit.id));
  return (
    <section className="costume" aria-labelledby="costume">
      <div className="costume-head">
        <Picture src={unit.outfit} name={unit.costume} className="outfit" />
        <h2 id="costume">{unit.costume}</h2>
        <LevelSelect unit={unit} owned={save.owned} dispatch={dispatch} />
        <button
          type="button"
          onClick={() => {
            dispatch({ type: 'carry', unitId: unit.id });
            go('/teams');
          }}
        >
          Add to team
        </button>
      </div>
      {unit.numbers ? (
        <LevelTable numbers={unit.numbers} level={save.owned[unit.id]} />
      ) : (
        <p className="muted">SP and cooldown are not known yet.</p>
      )}
      <h3>Skill</h3>
      <Skill unit={unit} />
      <h3>
        <label htmlFor="notes">My notes</label>
      </h3>
      <textarea
        id="notes"
        rows={3}
        maxLength={4000}
        value={save.notes[unit.id] ?? ''}
        onChange={(e) => {
          dispatch({ type: 'note', unitId: unit.id, text: e.target.value });
        }}
      />
      {teams.length > 0 && (
        <p>
          On {teams.length === 1 ? 'team' : 'teams'}: {teams.map((t) => t.name).join(', ')}
        </p>
      )}
    </section>
  );
}

export function CharacterPage({ character, save, dispatch }: Props) {
  const { query } = useAddress();
  const { attributes, costumes } = character;
  const unit = costumes.find((u) => u.id === query.get('costume')) ?? costumes[0];
  if (!unit) return null;
  return (
    <main>
      <p className="crumbs">
        <Link to="/characters">Characters</Link> / {character.name}
      </p>
      <div className="profile">
        <div>
          <Portrait unit={unit} className="big" />
          <dl>
            <dt>Stars</dt>
            <dd>
              <Stars count={character.stars} />
            </dd>
            <dt>Element</dt>
            <dd>
              {attributes ? (
                <>
                  <ElementIcon element={attributes.element} /> {ELEMENTS[attributes.element].name}
                </>
              ) : (
                'Not known yet'
              )}
            </dd>
            <dt>Damage</dt>
            <dd>{attributes?.damage ? DAMAGE[attributes.damage] : 'Not known yet'}</dd>
            {attributes?.role && (
              <>
                <dt>Role</dt>
                <dd>{ROLES[attributes.role]}</dd>
              </>
            )}
          </dl>
        </div>
        <div>
          <h1>{character.name}</h1>
          <div className="costume-picker" role="group" aria-label="Costumes">
            {costumes.map((u) => (
              <button
                key={u.id}
                type="button"
                aria-pressed={u.id === unit.id}
                onClick={() => {
                  setQuery({ costume: u.id });
                }}
              >
                <Portrait unit={u} />
                <span>{u.costume}</span>
                <small>{u.id in save.owned ? `Owned +${save.owned[u.id] ?? 0}` : 'Not owned'}</small>
              </button>
            ))}
          </div>
          <Costume key={unit.id} unit={unit} save={save} dispatch={dispatch} />
          <section aria-labelledby="gear">
            <h2 id="gear">My gear on {character.name}</h2>
            <div className="gear-layout">
              <figure>
                {character.gearPicture === null ? (
                  <span className="picture none">No picture yet</span>
                ) : (
                  <Picture src={character.gearPicture} name="Exclusive gear" />
                )}
                <figcaption>Exclusive gear</figcaption>
              </figure>
              <GearEditor character={character} gear={save.gear} dispatch={dispatch} />
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
