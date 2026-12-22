import { spawn } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { gameIdOfPortrait } from '@teamdex/game-brown-dust-2';
import { findPlaces } from './places.ts';
import { createTeamdexServer } from './server.ts';

const PORT = 5178;
const url = `http://localhost:${PORT}`;

const { portraits, saveFile } = findPlaces(import.meta.dirname);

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
