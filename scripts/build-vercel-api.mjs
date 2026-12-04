import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';

const apiDir = path.resolve(process.cwd(), 'api');
const appBundleFile = path.join(apiDir, '_app.cjs');
const entryFile = path.join(apiDir, 'index.js');

fs.mkdirSync(apiDir, { recursive: true });

// 1. Bundle the entire Express + PostgreSQL + Firebase Admin app into a self-contained CJS module
//    so Vercel does not hit ESM/CJS interop issues or missing traced files in node_modules.
await esbuild.build({
  entryPoints: ['server/app.ts'],
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  external: ['pg-native', 'bullmq'],
  outfile: appBundleFile,
  logLevel: 'info',
});

// 2. Build a minimal ESM entrypoint with zero top-level external npm imports so any boot error
//    inside _app.cjs is caught inside vercelApiHandler and returned as structured JSON.
await esbuild.build({
  entryPoints: ['server/vercelEntry.ts'],
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  minifySyntax: true,
  external: ['./_app.cjs', './app.ts'],
  define: {
    __VERCEL_BUNDLED_CJS__: 'true',
  },
  outfile: entryFile,
  logLevel: 'info',
});

console.log('[build-vercel-api] Generated self-contained Vercel API bundle:', {
  entryFile,
  appBundleFile,
});
