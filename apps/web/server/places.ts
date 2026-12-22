import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

export interface Places {
  /** A copy of the game's picture files. Only ever read. */
  readonly pictures: string;
  readonly saveFile: string;
  /** Used by `npm run dev`, so trying things out never touches the real teams. */
  readonly devSaveFile: string;
}

/** Pictures and saved teams sit beside the repo, never in it. The repo is the first folder upwards with the game data. */
export function findPlaces(from: string): Places {
  let repo = from;
  while (!existsSync(join(repo, 'data', 'brown-dust-2', 'costumes.json'))) {
    if (repo === dirname(repo)) throw new Error('teamdex has to run from inside its own folder.');
    repo = dirname(repo);
  }
  const beside = dirname(repo);
  return {
    pictures: join(beside, 'Brown-Dust-2-Asset'),
    saveFile: join(beside, 'teamdex-save.json'),
    devSaveFile: join(beside, 'teamdex-save.dev.json'),
  };
}
