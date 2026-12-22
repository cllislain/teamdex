import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { gameIdOfPortrait, PORTRAIT_FOLDER } from '@teamdex/game-brown-dust-2';
import { createTeamdexServer } from './server.ts';

const PORT = 5178;
const url = `http://localhost:${PORT}`;

/** The repo folder: the first one upwards that holds the game data. */
function findRepo(from: string): string {
  for (let dir = from; dir !== dirname(dir); dir = dirname(dir)) {
    if (existsSync(join(dir, 'data', 'brown-dust-2', 'costumes.json'))) return dir;
  }
  throw new Error('teamdex has to run from inside its own folder.');
}

/** Pictures and saved teams sit beside the repo, never in it. */
const beside = dirname(findRepo(import.meta.dirname));
const portraits = join(beside, 'Brown-Dust-2-Asset', ...PORTRAIT_FOLDER);
const saveFile = join(beside, 'teamdex-save.json');

function openPage(): void {
  if (process.argv.includes('--open') && process.platform === 'win32') {
    spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore' });
  }
}

const server = createTeamdexServer({ client: join(import.meta.dirname, '..', 'client'), portraits, saveFile });
server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.log(`teamdex is already running: ${url}`);
    openPage();
    return;
  }
  console.error(error.message);
  process.exitCode = 1;
});
server.listen(PORT, '127.0.0.1', () => {
  void readdir(portraits)
    .catch((): string[] => [])
    .then((files) => {
      const count = files.filter((f) => gameIdOfPortrait(f) !== null).length;
      console.log(`teamdex: ${url}`);
      console.log(count > 0 ? `${count} portraits found.` : `No portraits found in ${portraits}. Initials will show.`);
      console.log(`Teams are saved in ${saveFile}`);
      console.log('Close this window to stop.');
      openPage();
    });
});
