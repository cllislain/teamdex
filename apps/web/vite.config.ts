import { copyFile } from 'node:fs/promises';
import { defineConfig, type Plugin } from 'vite';
import { findPlaces } from './server/places.ts';
import { createHandler } from './server/server.ts';
import { drawnPictures } from './site/pictures.ts';

/** Gives the live-reload page the same portraits and save requests as the real app, with a save file of its own. */
function localServer(): Plugin {
  return {
    name: 'teamdex-local-server',
    apply: 'serve',
    async configureServer(server) {
      const { pictures, saveFile, devSaveFile } = findPlaces(import.meta.dirname);
      // The first time, development starts from a copy of the real teams. It never writes to them.
      await copyFile(saveFile, devSaveFile, 1 /* COPYFILE_EXCL: keep an existing copy */).catch(() => undefined);
      const handle = createHandler({ client: '', pictures, saveFile: devSaveFile });
      server.middlewares.use((req, res, next) => {
        if (/^\/(?:api|pictures)\//.test(req.url ?? '')) handle(req, res);
        else next();
      });
    },
  };
}

/** GitHub Pages sends no headers of ours, so the page brings its own policy. It may not talk to anybody at all. */
const POLICY =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'none'; " +
  "base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'";

/** Turns the page into a site of plain files: our own pictures, and a page for every address. */
function site(): Plugin {
  return {
    name: 'teamdex-site',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'content-security-policy', content: POLICY }, injectTo: 'head-prepend' },
      { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' } },
      // A fan project among friends has no business in search results.
      { tag: 'meta', attrs: { name: 'robots', content: 'noindex' } },
      { tag: 'meta', attrs: { name: 'description', content: 'Teams, costumes and damage for Brown Dust 2.' } },
    ],
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        for (const [fileName, source] of drawnPictures()) this.emitFile({ type: 'asset', fileName, source });
        const page = bundle['index.html'];
        // GitHub answers every address it has no file for with this one, and the app finds its way from there.
        if (page?.type === 'asset') this.emitFile({ type: 'asset', fileName: '404.html', source: page.source });
      },
    },
  };
}

export default defineConfig(({ isSsrBuild, mode }) => {
  const isWeb = mode === 'web';
  return {
    root: import.meta.dirname,
    // The workflow says where GitHub puts the site; this is where a repository called teamdex goes.
    base: isWeb ? (process.env.SITE_BASE ?? '/teamdex/') : '/',
    plugins: isWeb ? [site()] : [localServer()],
    server: { host: '127.0.0.1', port: 5179, strictPort: true },
    build: {
      outDir: isWeb ? 'dist/site' : 'dist/client',
      emptyOutDir: true,
      target: 'es2023',
      // Everything stays a file of its own, so the server's strict Content Security Policy needs no exceptions.
      assetsInlineLimit: 0,
      chunkSizeWarningLimit: 1200,
    },
    // The server is bundled into one file, so running teamdex needs Node and nothing else.
    ssr: { noExternal: isSsrBuild === true ? true : [] },
  };
});
