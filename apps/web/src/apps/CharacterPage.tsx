import { DAMAGE, ELEMENTS, LEVELS, lineups, ROLES, type CostumeNumbers } from '@teamdex/game-brown-dust-2';
import { useState } from 'react';
import { useTeamdex } from '../context.ts';
import { Icon } from '../desk/icons.tsx';
import { turnTo } from '../desk/windows.ts';
import { Link, usePlace, useQuery } from '../router.tsx';
import { currentTeam } from '../state.ts';
import { GearEditor } from '../ui/GearEditor.tsx';
import { ElementIcon, Picture, Portrait, Stars } from '../ui/Picture.tsx';
import { SkillText } from '../ui/SkillText.tsx';
import { MyLevel, MyPotentials } from '../ui/Level.tsx';
import type { Unit } from '../units.ts';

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
              {LEVELS.map((name, i) => (
                <td key={name} className={mark(i)}>
                  {numbers[row]?.[i] ?? '?'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Costume({ unit }: { unit: Unit }) {
  const { save, dispatch, open } = useTeamdex();
  const [looked, setLooked] = useState<number | null>(null);
  const level = looked ?? unit.level;
  const teams = save.teams.filter((t) => t.slots.some((s) => s.unitId === unit.id));
  const meta = lineups.filter((l) => l.members.some((m) => m.unitId === unit.id)).length;
  const isHere = currentTeam(save).slots.some((s) => s.unitId === unit.id);
  return (
    <section className="costume" aria-label={unit.costume}>
      <div className="costume-head">
        <Picture src={unit.outfit} name={unit.costume} className="outfit" />
        <h3>{unit.costume}</h3>
        {unit.skill?.attack && (
          <button
            type="button"
            onClick={() => {
              open(`/damage?unit=${unit.id}`);
            }}
          >
            Damage
          </button>
        )}
        <button
          type="button"
          className="main"
          title={currentTeam(save).name}
          onClick={() => {
            if (!isHere) dispatch({ type: 'join', unitId: unit.id });
            open('/teams');
          }}
        >
          {isHere ? 'On the open team' : 'Add to team'}
        </button>
      </div>
      <div className="row my-level">
        <span>Mine</span>
        <MyLevel unit={unit} />
        {Object.hasOwn(save.owned, unit.id) && <MyPotentials unit={unit} />}
      </div>
      <div className="skill-head">
        <h4>{unit.skill?.skill ?? 'Skill'}</h4>
        <span className="choice" role="group" aria-label="Show the skill at">
          {LEVELS.slice(0, 6).map((name, i) => (
            <button
              key={name}
              type="button"
              aria-pressed={i === level}
              onClick={() => {
                setLooked(i);
              }}
            >
              {name}
            </button>
          ))}
        </span>
      </div>
      {unit.skill ? (
        <SkillText skill={unit.skill} level={level} />
      ) : (
        <p className="muted">Nobody lists this skill yet.</p>
      )}
      {unit.numbers ? (
        <LevelTable numbers={unit.numbers} level={level} />
      ) : (
        <p className="muted">SP is not known yet.</p>
      )}
      <h4>
        <label htmlFor={`notes-${unit.id}`}>My notes</label>
      </h4>
      <textarea
        id={`notes-${unit.id}`}
        rows={3}
        maxLength={4000}
        value={save.notes[unit.id] ?? ''}
        onChange={(e) => {
          dispatch({ type: 'note', unitId: unit.id, text: e.target.value });
        }}
      />
      {teams.length > 0 && (
        <p className="row">
          On
          {teams.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                dispatch({ type: 'switch-team', id: t.id });
                open('/teams');
              }}
            >
              {t.name}
            </button>
          ))}
        </p>
      )}
      {meta > 0 && (
        <p>
          <Link to={`/lineups?q=${encodeURIComponent(unit.name)}`}>
            In {meta} meta {meta === 1 ? 'team' : 'teams'}
          </Link>
        </p>
      )}
    </section>
  );
}

export function CharacterPage() {
  const { characters, save, dispatch } = useTeamdex();
  const { to } = usePlace();
  const { query, setQuery } = useQuery();
  const slug = to.split('?')[0]?.split('/')[2];
  const character = characters.find((c) => c.slug === slug);
  const unit = character?.costumes.find((u) => u.id === query.get('costume')) ?? character?.costumes[0];
  if (!character || !unit) return null;
  const { attributes, costumes } = character;
  const favourite = save.favourites.includes(character.slug);
  const at = characters.indexOf(character);
  const turn = (by: -1 | 1) => () => {
    const next = characters[(at + by + characters.length) % characters.length];
    if (!next) return;
    dispatch({ type: 'windows', change: (w) => turnTo(w, `characters/${character.slug}`, `/characters/${next.slug}`) });
  };
  const facts = [
    ['Element', attributes ? ELEMENTS[attributes.element].name : 'Not known yet'],
    ['Damage', attributes ? DAMAGE[attributes.damage] : 'Not known yet'],
    ...(attributes?.role ? [['Role', ROLES[attributes.role]]] : []),
    ...(unit.skill?.tier ? [['Tier', `${unit.skill.tier} as attacker`]] : []),
  ] as const;
  return (
    <div className="app profile">
      <div className="profile-card" data-element={attributes?.element}>
        <Portrait unit={unit} className="big" />
        <div className="profile-name">
          {attributes && <ElementIcon element={attributes.element} />}
          <Stars count={character.stars} />
          <button
            type="button"
            className="favourite"
            aria-pressed={favourite}
            aria-label="Favourite"
            title="Favourite"
            onClick={() => {
              dispatch({ type: 'favourite', slug: character.slug });
            }}
          >
            <Icon sign="star" />
          </button>
        </div>
        <div className="row turn-page">
          <button type="button" aria-label="Character before" title="Character before" onClick={turn(-1)}>
            <Icon sign="back" />
          </button>
          <button type="button" aria-label="Next character" title="Next character" onClick={turn(1)}>
            <Icon sign="next" />
          </button>
        </div>
        <dl>
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="profile-main">
        <div className="costume-picker" role="group" aria-label="Costumes">
          {costumes.map((u) => (
            <button
              key={u.id}
              type="button"
              data-costume={u.id}
              aria-pressed={u.id === unit.id}
              onClick={() => {
                setQuery({ costume: u.id });
              }}
            >
              <span className="art" data-element={attributes?.element}>
                <Portrait unit={u} />
              </span>
              <span>{u.costume}</span>
              {u.mine && <small>+{save.owned[u.id]}</small>}
            </button>
          ))}
        </div>
        <Costume key={unit.id} unit={unit} />
        <section aria-label={`My gear on ${character.name}`}>
          <h3>My gear on {character.name}</h3>
          <div className="gear-layout">
            <figure>
              {character.gearPicture === null ? (
                <span className="picture none">No picture yet</span>
              ) : (
                <Picture src={character.gearPicture} name="Exclusive gear" />
              )}
              <figcaption>Exclusive gear</figcaption>
            </figure>
            <GearEditor character={character} />
          </div>
        </section>
      </div>
    </div>
  );
}
