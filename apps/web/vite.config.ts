import { copyFile } from 'node:fs/promises';
import { defineConfig, type Plugin } from 'vite';
import { findPlaces } from './server/places.ts';
import { createHandler } from './server/server.ts';

/** Gives the live-reload page the same portraits and save requests as the real app, with a save file of its own. */
function localServer(): Plugin {
  return {
    name: 'teamdex-local-server',
    apply: 'serve',
    async configureServer(server) {
      const { portraits, saveFile, devSaveFile } = findPlaces(import.meta.dirname);
      // The first time, development starts from a copy of the real teams. It never writes to them.
      await copyFile(saveFile, devSaveFile, 1 /* COPYFILE_EXCL: keep an existing copy */).catch(() => undefined);
      const handle = createHandler({ client: '', portraits, saveFile: devSaveFile });
      server.middlewares.use((req, res, next) => {
        if (/^\/(?:api|portraits)\//.test(req.url ?? '')) handle(req, res);
        else next();
      });
    },
  };
}

export default defineConfig(({ isSsrBuild }) => ({
  root: import.meta.dirname,
  plugins: [localServer()],
  server: { host: '127.0.0.1', port: 5179, strictPort: true },
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
    target: 'es2023',
    // Everything stays a file of its own, so the server's strict Content Security Policy needs no exceptions.
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1200,
  },
  // The server is bundled into one file, so running teamdex needs Node and nothing else.
  ssr: { noExternal: isSsrBuild === true ? true : [] },
}));
