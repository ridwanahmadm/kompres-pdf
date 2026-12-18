// Menyalin library ke vendor/ supaya aplikasi jalan tanpa internet dan tanpa build.
// Jalankan: npm run vendor
import { cp, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nm = join(root, 'node_modules');
const out = join(root, 'vendor');
await mkdir(out, { recursive: true });

await cp(join(nm, 'pdf-lib/dist/pdf-lib.esm.min.js'), join(out, 'pdf-lib.esm.min.js'));
// Build "legacy" pdf.js dipakai supaya jalan di browser yang agak lama juga.
await cp(join(nm, 'pdfjs-dist/legacy/build/pdf.min.mjs'), join(out, 'pdf.min.mjs'));
await cp(join(nm, 'pdfjs-dist/legacy/build/pdf.worker.min.mjs'), join(out, 'pdf.worker.min.mjs'));
await cp(join(nm, 'pdfjs-dist/cmaps'), join(out, 'cmaps'), { recursive: true });
await cp(join(nm, 'pdfjs-dist/standard_fonts'), join(out, 'standard_fonts'), { recursive: true });
await cp(join(nm, 'pdf-lib/LICENSE.md'), join(out, 'LICENSE-pdf-lib.md'));
await cp(join(nm, 'pdfjs-dist/LICENSE'), join(out, 'LICENSE-pdfjs'));
console.log('vendor/ siap');
