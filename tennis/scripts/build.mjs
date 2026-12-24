import { build } from 'esbuild';
import { mkdir, copyFile } from 'node:fs/promises';
await mkdir('dist', { recursive: true });
await build({ entryPoints: ['src/app.js'], bundle: true, outfile: 'dist/app.js', format: 'iife', target: ['es2017'], minify: true, legalComments: 'eof' });
for (const name of ['index.html', 'style.css', '_headers']) await copyFile('public/' + name, 'dist/' + name);
console.log('Built TV and phone pages.');
