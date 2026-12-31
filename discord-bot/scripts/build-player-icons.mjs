import { readFileSync, writeFileSync } from 'node:fs';
import { createCanvas, Path2D } from '@napi-rs/canvas';

const source = readFileSync(new URL('../activity/ui.tsx', import.meta.url), 'utf8');
const paths = Object.fromEntries([...source.matchAll(/^ {2}(\w+): '([^']+)',$/gm)].map((m) => [m[1], m[2]]));
paths.stats = 'M4 13h4v7H4zm6-9h4v16h-4zm6 5h4v11h-4z';
paths.open = 'M4 5h8v2H6v11h11v-6h2v8H4zm10-1h6v6h-2V7.400l-7 7-1.400-1.400 7-7H14z';
paths.stop = 'M6 6h12v12H6z';
paths.pen = 'm15.500 4.300 4.200 4.200L9 19.200 4 20l.800-5z';
const out = new URL('../../ethone-next/public/bot-icons/', import.meta.url);
for (const name of ['play', 'pause', 'next', 'prev', 'shuffle', 'repeat', 'heart', 'volume', 'mute', 'tune', 'gear', 'close', 'plus', 'crown', 'check', 'trash', 'mic', 'list', 'shelf', 'stats', 'open', 'stop', 'back', 'after', 'pen', 'search', 'upload']) {
  const canvas = createCanvas(96, 96);
  const ctx = canvas.getContext('2d');
  ctx.scale(4, 4);
  ctx.fillStyle = '#f4f4f6';
  ctx.fill(new Path2D(paths[name].replace(/(\.\d+?)0+(?=\D|$)/g, '$1')), 'evenodd');
  writeFileSync(new URL(`p_${name}.png`, out), canvas.toBuffer('image/png'));
}
