const { createCanvas, GlobalFonts, Path2D } = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, '..', 'ethone-next', 'public');
GlobalFonts.registerFromPath(path.join(SITE, 'fonts', 'studio', 'bricolage-grotesque-normal-latin.woff2'), 'Bricolage');

const SHIELD = 'M50 4 90 16v30c0 26-16 42-40 52C26 88 10 72 10 46V16z';
const LETTER = 'M41 26H72L69 37H50L47.8 45H63.7L61 55H45.1L43 63H62L59 74H28z';
const BG = '#1C1D22';
const LIGHT = '#F4F4F6';

function shield(ctx, cx, cy, height, front, back) {
  const k = height / 94;
  ctx.save();
  ctx.translate(cx - 50 * k, cy - 51 * k);
  ctx.scale(k, k);
  ctx.fillStyle = front;
  ctx.fill(new Path2D(SHIELD));
  ctx.fillStyle = back;
  ctx.fill(new Path2D(LETTER));
  ctx.restore();
}

function mark(size) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, size, size);
  shield(ctx, size / 2, size / 2, size * 0.74, LIGHT, BG);
  return canvas.toBuffer('image/png');
}

function banner(W, H) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const u = H / 384;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  shield(ctx, W * 0.86, H * 0.56, H * 1.45, '#24252B', '#24252B');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.save();
  ctx.translate(W / 2, 232 * u);
  ctx.transform(1, 0, -0.2, 1, 0, 0);
  ctx.font = `800 ${230 * u}px Bricolage`;
  ctx.fillStyle = LIGHT;
  ctx.fillText('ETHO', 0, 0);
  ctx.restore();
  ctx.font = `600 ${30 * u}px Bricolage`;
  ctx.fillStyle = '#FFC53D';
  ctx.fillText('Protection, musique, tickets et niveaux', W / 2, 296 * u);
  return canvas.toBuffer('image/png');
}

const write = (file, data) => fs.writeFileSync(file, data);
write(path.join(ROOT, 'assets', 'etho-avatar.png'), mark(1024));
write(path.join(SITE, 'branding', 'etho-mark.png'), mark(1024));
for (const icon of ['logo', 'ethone']) write(path.join(SITE, 'bot-icons', `${icon}.png`), mark(128));
write(path.join(SITE, 'branding', 'etho-banner.png'), banner(1360, 480));
write(path.join(ROOT, 'assets', 'etho-banner.png'), banner(960, 384));
write(path.join(SITE, 'branding', 'etho-discord-banner.png'), banner(1500, 600));
write(path.join(SITE, 'branding', 'etho-logo.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 4 80 94"><path fill="#ffffff" fill-rule="evenodd" d="${SHIELD}${LETTER}"/></svg>`);
