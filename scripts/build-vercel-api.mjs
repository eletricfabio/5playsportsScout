import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';

const outFile = path.resolve(process.cwd(), 'api', 'index.js');
fs.mkdirSync(path.dirname(outFile), { recursive: true });

await esbuild.build({
  entryPoints: ['server/vercelEntry.ts'],
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  packages: 'external',
  outfile: outFile,
  logLevel: 'info',
});

console.log('[build-vercel-api] Generated ESM serverless bundle at', outFile);
