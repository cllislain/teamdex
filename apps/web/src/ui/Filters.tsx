import { DAMAGE, ELEMENTS, type CharacterAttributes, type Damage, type Element } from '@teamdex/game-brown-dust-2';
import type { ReactNode } from 'react';
import { setQuery } from '../router.tsx';
import { ElementIcon } from './Picture.tsx';

interface ChoiceProps {
  /** The name in the address, such as "element". */
  readonly name: string;
  readonly label: string;
  readonly query: URLSearchParams;
  readonly options: readonly (readonly [value: string, label: ReactNode])[];
}

/** A row of buttons where one or none is on. */
export function Choice({ name, label, query, options }: ChoiceProps) {
  const now = query.get(name);
  return (
    <div className="choice" role="group" aria-label={label}>
      {options.map(([value, text]) => (
        <button
          key={value}
          type="button"
          aria-pressed={now === value}
          onClick={() => {
            setQuery({ [name]: now === value ? null : value });
          }}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ query, label }: { query: URLSearchParams; label: string }) {
  return (
    <input
      type="search"
      className="search"
      placeholder={label}
      aria-label={label}
      autoComplete="off"
      value={query.get('q') ?? ''}
      onChange={(e) => {
        setQuery({ q: e.target.value });
      }}
    />
  );
}

export function AttributeFilters({ query }: { query: URLSearchParams }) {
  return (
    <>
      <Choice
        name="element"
        label="Element"
        query={query}
        options={(Object.keys(ELEMENTS) as Element[]).map((e) => [e, <ElementIcon key={e} element={e} />])}
      />
      <Choice
        name="stars"
        label="Stars"
        query={query}
        options={[
          ['5', '5★'],
          ['4', '4★'],
          ['3', '3★'],
        ]}
      />
      <Choice
        name="damage"
        label="Damage type"
        query={query}
        options={(Object.keys(DAMAGE) as Damage[]).map((d) => [d, DAMAGE[d]])}
      />
    </>
  );
}

/** Whether something passes the element, star and damage filters in the address. */
export function passes(
  query: URLSearchParams,
  { stars, attributes }: { readonly stars: number; readonly attributes: CharacterAttributes | null },
): boolean {
  const [element, star, damage] = ['element', 'stars', 'damage'].map((name) => query.get(name));
  return (
    (!element || attributes?.element === element) &&
    (!star || String(stars) === star) &&
    (!damage || attributes?.damage === damage)
  );
}

const FILTERS = ['q', 'element', 'stars', 'damage', 'have', 'sp'];

export function ClearFilters({ query }: { query: URLSearchParams }) {
  if (!FILTERS.some((name) => query.has(name))) return null;
  return (
    <button
      type="button"
      className="link"
      onClick={() => {
        setQuery(Object.fromEntries(FILTERS.map((name) => [name, null])));
      }}
    >
      Clear filters
    </button>
  );
}
