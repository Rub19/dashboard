import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'activity');

export interface HubAssets {
  html: string;
  files: Map<string, { body: Buffer; type: string }>;
}

const TYPES: Record<string, string> = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };

export async function buildHubAssets(define: { clientId: string; preview?: boolean }): Promise<HubAssets> {
  const out = await build({
    entryPoints: [path.join(ROOT, 'main.tsx')],
    bundle: true,
    minify: true,
    write: false,
    format: 'esm',
    target: 'es2022',
    outdir: '/',
    entryNames: '[name]-[hash]',
    assetNames: '[name]-[hash]',
    jsx: 'automatic',
    jsxImportSource: 'preact',
    loader: { '.woff2': 'file' },
    define: { __CLIENT_ID__: JSON.stringify(define.clientId), __PREVIEW__: String(Boolean(define.preview)) },
    logLevel: 'silent',
  });
  const files = new Map<string, { body: Buffer; type: string }>();
  let js = '';
  let css = '';
  for (const f of out.outputFiles) {
    const name = path.basename(f.path);
    const ext = path.extname(name);
    if (ext === '.js') js = name;
    if (ext === '.css') css = name;
    files.set(name, { body: Buffer.from(f.contents), type: TYPES[ext] ?? 'application/octet-stream' });
  }
  const html = readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace('%CSS%', css).replace('%JS%', js);
  return { html, files };
}
