import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const root = path.resolve(process.argv[2] || fileURLToPath(new URL('../', import.meta.url)));
const output = path.resolve(process.argv[3] || path.join(root, 'public/gina-training-lab-updated.zip'));
const manifest = await readFile(new URL('./source-files.txt', import.meta.url), 'utf8');
const allowed = new Set(manifest.trim().split(/\r?\n/));
const files = {};
async function collect(directory, relative = '') {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) continue;
    const name = relative ? `${relative}/${entry.name}` : entry.name;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory() && [...allowed].some(file => file.startsWith(name + '/'))) await collect(absolute, name);
    else if (entry.isFile() && allowed.has(name)) files[name] = new Uint8Array(await readFile(absolute));
  }
}

await collect(root);
await mkdir(path.dirname(output), { recursive: true });
await writeFile(output, zipSync(files, { level: 6 }));
console.log(`Source archive prepared with ${Object.keys(files).length} files.`);
