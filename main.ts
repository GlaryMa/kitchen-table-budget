// The Kitchen Table — hand-in program (Node 22, standard library only).
// The site is plain static files under app/: index.html opens in a browser,
// its modules and stylesheet are files under app/, and nothing it runs,
// styles or shows loads over the network. This program copies app/ and
// screenshots/ from beside this file to /output and writes
// /output/dossier.json with the vendored make.fun library — the summary the
// judge reads (screenshots, first-load bytes, and the site's source).
// Leave vendor/makefun-frontend.ts as it is: the gate rebuilds the dossier
// with its own copy and compares the two byte for byte.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-frontend.ts';
import type { DossierCaps } from './vendor/makefun-frontend.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own caps (from the kit's RULES.txt): at most 4 screenshots,
// each at most 256 KiB; app/ at most 993 files and directories and 16 MiB;
// the dossier text at most 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'app'), join(out, 'app'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`wrote ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
