import { DAMAGE, ELEMENTS, type CharacterAttributes, type Damage, type Element } from '@teamdex/game-brown-dust-2';
import type { ReactNode } from 'react';
import { useTeamdex } from '../context.ts';
import { useQuery } from '../router.tsx';
import { ElementIcon } from './Picture.tsx';

interface ChoiceProps {
  /** The name in the address, such as "element". */
  readonly name: string;
  readonly label: string;
  readonly options: readonly (readonly [value: string, label: ReactNode])[];
  /** What is on when the address does not say. */
  readonly usual?: string;
}

/** A row of buttons where one or none is on. */
export function Choice({ name, label, options, usual }: ChoiceProps) {
  const { query, setQuery } = useQuery();
  const now = query.get(name) ?? usual ?? null;
  return (
    <div className="choice" role="group" aria-label={label}>
      {options.map(([value, text]) => (
        <button
          key={value}
          type="button"
          aria-pressed={now === value}
          onClick={() => {
            setQuery({ [name]: now === value && usual === undefined ? null : value });
          }}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ label }: { label: string }) {
  const { query, setQuery } = useQuery();
  return (
    <input
      type="search"
      className="search"
      placeholder={label}
      aria-label={label}
      autoComplete="off"
      maxLength={120}
      value={query.get('q') ?? ''}
      onChange={(e) => {
        setQuery({ q: e.target.value });
      }}
    />
  );
}

/** Element, stars and damage type. */
export function AttributeFilters() {
  return (
    <>
      <Choice
        name="element"
        label="Element"
        options={(Object.keys(ELEMENTS) as Element[]).map((e) => [e, <ElementIcon key={e} element={e} />])}
      />
      <Choice
        name="stars"
        label="Stars"
        options={[
          ['5', '5★'],
          ['4', '4★'],
          ['3', '3★'],
        ]}
      />
      <Choice
        name="damage"
        label="Damage type"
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

/** Only costumes the owner has. There is nothing to choose until there is a list. */
export function MineFilter({
  text = 'Mine',
  missing = false,
  usual,
}: {
  text?: string;
  missing?: boolean;
  /** On until he says otherwise. */
  usual?: boolean;
}) {
  const { owned } = useTeamdex().save;
  if (Object.keys(owned).length === 0) return null;
  if (usual) {
    return (
      <Choice
        name="mine"
        label="Owned"
        usual="yes"
        options={[
          ['yes', text],
          ['all', 'All'],
        ]}
      />
    );
  }
  return (
    <Choice name="mine" label="Owned" options={[['yes', text], ...(missing ? [['no', 'Missing'] as const] : [])]} />
  );
}

const FILTERS = ['mine', 'q', 'element', 'stars', 'damage', 'have', 'sp', 'gives', 'target', 'kind'];

export function ClearFilters() {
  const { query, setQuery } = useQuery();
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
