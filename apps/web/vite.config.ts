import { defineConfig } from 'vite';

export default defineConfig(({ isSsrBuild }) => ({
  root: import.meta.dirname,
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
