import { useId, useState } from 'react';
import { Icon } from '../desk/icons.tsx';
import { matches, plain, type Unit } from '../units.ts';
import { Portrait } from './Picture.tsx';

export interface Person {
  readonly id: string;
  readonly name: string;
  readonly face: Unit;
}
interface Props {
  readonly label: string;
  readonly people: readonly Person[];
  readonly picked: readonly string[];
  readonly most: number;
  readonly onChange: (picked: readonly string[]) => void;
}

/** Type a name, click a face. Clicking a picked one takes it out again. */
export function PeoplePicker({ label, people, picked, most, onChange }: Props) {
  const [text, setText] = useState('');
  const field = useId();
  // Names that begin like that come before names that have it somewhere.
  const rank = (p: Person) => (plain(p.name).startsWith(plain(text)) ? 0 : 1);
  const found =
    text.trim() === ''
      ? []
      : people
          .filter((p) => !picked.includes(p.id) && matches(text, p.name))
          .toSorted((a, b) => rank(a) - rank(b))
          .slice(0, 6);
  const pick = (id: string) => {
    onChange([...picked, id]);
    setText('');
  };
  return (
    <div className="people">
      <div className="number">
        <label htmlFor={field}>{label}</label>
        <input
          id={field}
          type="search"
          placeholder={picked.length < most ? 'Type a name' : `${most} is the most`}
          autoComplete="off"
          maxLength={60}
          disabled={picked.length >= most}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
          }}
          onKeyDown={(e) => {
            const [first] = found;
            if (e.key === 'Enter' && first) pick(first.id);
          }}
        />
      </div>
      {found.length > 0 && (
        <div className="row">
          {found.map((p) => (
            <button
              key={p.id}
              type="button"
              className="with-picture"
              onClick={() => {
                pick(p.id);
              }}
            >
              <Portrait unit={p.face} className="tiny" /> {p.name}
            </button>
          ))}
        </div>
      )}
      {found.length === 0 && text.trim() !== '' && <p className="muted">Nobody by that name.</p>}
      {picked.length > 0 && (
        <div className="row">
          {picked.map((id) => {
            const person = people.find((p) => p.id === id);
            return (
              person && (
                <button
                  key={id}
                  type="button"
                  className="with-picture"
                  title="Take out again"
                  onClick={() => {
                    onChange(picked.filter((x) => x !== id));
                  }}
                >
                  <Portrait unit={person.face} className="tiny" /> {person.name} <Icon sign="close" />
                </button>
              )
            );
          })}
        </div>
      )}
    </div>
  );
}
