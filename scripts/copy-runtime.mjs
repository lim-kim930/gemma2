import { cp, mkdir, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const source = resolve('node_modules/@litert-lm/core/wasm');
const target = resolve('public/runtime');
await mkdir(target, { recursive: true });
let count = 0;
async function collect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = resolve(directory, entry.name);
    if (entry.isDirectory()) await collect(file);
    else if (/\.wasm$/.test(entry.name) || /(?:wasm|worker).*\.(?:js|mjs)$/.test(entry.name)) {
      await cp(file, resolve(target, entry.name));
      count++;
    }
  }
}
await collect(source);
if (!count) throw new Error('LiteRT-LM WASM runtime assets were not found.');
console.log(`LiteRT-LM: ${count} runtime assets copied for local inference.`);
