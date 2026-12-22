// Prepara o site para a Vercel: apps/web/dist (páginas) e apps/server/dist/vercel.mjs (servidor).
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

await build({
  entryPoints: [path.join(ROOT, 'apps/server/src/vercel.ts')],
  outfile: path.join(ROOT, 'apps/server/dist/vercel.mjs'),
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  // O SQLite só é usado no PC; os outros são aceleradores opcionais do "ws" e do "pg".
  external: ['better-sqlite3', 'bufferutil', 'utf-8-validate', 'pg-native'],
  // Bibliotecas em CommonJS dentro de um módulo ES precisam de um `require`.
  banner: { js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);" },
  legalComments: 'none',
  logLevel: 'info',
});

const web = spawnSync('npm', ['run', 'build:site'], { cwd: ROOT, stdio: 'inherit', shell: true });
process.exit(web.status ?? 1);
