import { useTeamdex } from '../context.ts';
import { useQuery } from '../router.tsx';
import { Choice } from '../ui/Filters.tsx';

const TURNS: readonly (readonly [string, string])[] = [
  [
    'Turns',
    'Your team acts on turns 1, 3, 5 and so on. The enemy acts on the even ones. A buff of 4 turns therefore covers two of yours.',
  ],
  [
    'SP',
    'The team shares one pool. It starts at 15 and holds 20. In most PvE nothing comes back by itself, so basic attacks and SP skills refill it. In PvP each side gets 6 back every turn.',
  ],
  [
    'SP given by a skill',
    'The first turn has to be paid from the 15 you start with. SP a skill gives back helps from the next turn on.',
  ],
  ['Swapping', 'Characters can be swapped until turn 3 starts.'],
  ['Death time', 'In story and events, enemies get deadly after turn 10. Fiend Hunter and Guild Raid do not have it.'],
  ['Before turn 1', 'Some skills, such as Granhildr’s guards, are cast before the fight starts. They still cost SP.'],
  ['Team size', '5 characters on 3 by 4 tiles. Guild Raid takes 7 on 5 by 5. Never two costumes of one character.'],
];
const DAMAGE: readonly (readonly [string, string])[] = [
  [
    'Chains',
    'Every hit on a target adds 1 chain, and each chain adds 10% damage. They stop counting at 100 and start over each turn. Chain Reinforcement adds one more per hit.',
  ],
  ['Crits', 'Crit rate above 100% is not lost: each 1% turns into 6% crit damage.'],
  [
    'Elements',
    'Fire beats wind, wind beats water, water beats fire. Light and dark beat each other. Property damage only counts with the better element.',
  ],
  [
    'Vulnerability and damage up',
    'They add to each other, then multiply everything else. Some only work for one damage type or element.',
  ],
  ['DEF and M.RES', 'They take off their percentage, up to 90%. Shred lowers them for the whole team.'],
  ['Fixed damage', 'Ignores DEF, buffs and crits. Chains and elements still raise it.'],
  [
    'HP damage',
    'Skills that hit for a share of the target’s HP stop at 50,000. A basic attack that knocks one enemy into another deals 25% of max HP; knock-back skills deal far more.',
  ],
  ['Damage over time', 'Lands at the end of every turn, yours and the enemy’s: a bleed of 6 turns lands six times.'],
];
const KEYS: readonly (readonly [string, string])[] = [
  ['Left and right', 'At home: choose a team'],
  ['Enter, F, R', 'At home: open the team, fight, turn its cartridge over'],
  [
    'Right-click',
    'A costume anywhere: page, team, level, potentials. Also cartridges, the keys on the bar, and the home screen. With Shift, the browser’s own menu',
  ],
  ['/', 'Search in the window on top'],
  ['Alt 1 to 9', 'The keys on the bar'],
  ['Alt `', 'The next window'],
  ['Middle click a key on the bar', 'Close that window'],
  ['Ctrl K', 'All apps and search'],
  ['Alt W', 'Close the window on top'],
  ['Alt D', 'Go home'],
  ['Alt with an arrow', 'Snap the window left or right, fill the screen, or let it go'],
  ['Double-click a title', 'Fill the screen, or back'],
  ['Ctrl Z', 'Undo the last change, also to levels, lists and loaded backups'],
  ['Up and down in a number', 'One more or less, with Shift ten'],
  ['1 to 5 in the tier list', 'Put who you clicked in that row, 0 to take them out'],
  ['?', 'This list'],
  ['Delete', 'Take the selected card off the board'],
  ['Escape', 'Close a menu, or put a card down'],
];
const PAGES = { turns: TURNS, damage: DAMAGE, keys: KEYS } as const;

/** The rules of the game in short, and of this console. */
export function Guide() {
  const { query } = useQuery();
  const { open } = useTeamdex();
  const page = (Object.keys(PAGES) as (keyof typeof PAGES)[]).find((p) => p === query.get('page')) ?? 'turns';
  return (
    <div className="app">
      <div className="row">
        <Choice
          name="page"
          label="Topic"
          usual="turns"
          options={[
            ['turns', 'Turns and SP'],
            ['damage', 'Damage'],
            ['keys', 'Keys'],
          ]}
        />
        <button
          type="button"
          onClick={() => {
            open('/guide/new');
          }}
        >
          What&apos;s new
        </button>
      </div>
      <dl className="guide">
        {PAGES[page].map(([name, text]) => (
          <div key={name}>
            <dt>{page === 'keys' ? <kbd>{name}</kbd> : name}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      {page === 'damage' && (
        <>
          <h3>The whole formula</h3>
          <p className="formula">
            ATK × skill % × (1 + ATK up) × (1 + crit damage) × (1 + 10% × chains) × (1 + vulnerability + damage up) × (1
            + property) × (1 − DEF)
          </p>
          <p className="muted">
            From the{' '}
            <a href="https://botan14xd.github.io/BD2-Overview/" target="_blank" rel="noreferrer">
              Tactical Compendium
            </a>
            . The Damage app does this sum for you.
          </p>
        </>
      )}
    </div>
  );
}
