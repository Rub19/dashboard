import assert from 'node:assert/strict';
import { AuxBattle, TIMING } from '../src/modules/hub/auxBattle.js';
import { parseLrc, cleanTitle, lineAt, parseWordFile, spreadWords } from '../src/modules/music/services/lyricsService.js';
import { buildFilters, filterSpeed, normalizeFilter } from '../src/modules/music/services/musicFilters.js';
import type { Track } from '../src/modules/music/types/music.js';

const track = (id: string, duration = 200): Track => ({ id, title: id, artist: 'a', duration, thumbnail: '', url: '', source: 'DIRECT', requestedBy: { id: '0', tag: '' }, addedAt: '' });
const seat = (id: string) => ({ id, name: id, avatar: null });
const played: string[] = [];
let ended = 0;
let alive = true;
const audio = { play: async (t: Track) => (played.push(t.id), true), end: async () => void ended++, alive: () => alive };

let now = 1000;
const b = new AuxBattle('u1', audio, () => 0.999);
assert.equal(b.start(now), false);
assert.ok(b.sit(seat('u1')) && b.sit(seat('u2')) && b.sit(seat('u3')));
assert.equal(b.sit(seat('u1')), false);
assert.ok(b.start(now));

for (let round = 1; round <= 3; round++) {
  assert.equal(b.phase, 'pick');
  assert.equal(b.round, round);
  assert.equal(b.pick('spectateur', track('x'), 0), false);
  b.pick('u1', track(`r${round}-1`), 999);
  assert.equal(b.pickOf('u1')!.start, 180);
  b.pick('u2', track(`r${round}-2`), -5);
  assert.equal(b.pickOf('u2')!.start, 0);
  b.pick('u3', track(`r${round}-3`), 10);
  await b.tick(now);
  assert.equal(b.phase, 'duel');
  assert.equal(b.vote('u3', 'holder'), false);

  now += TIMING.clip;
  await b.tick(now);
  assert.equal(b.duel!.stage, 'challenger');
  assert.equal(b.vote('u1', 'holder'), false);
  assert.ok(b.vote('u3', 'challenger') && b.vote('v', 'holder') && b.vote('v', 'challenger'));
  assert.equal(b.tally().challenger.length, 2);
  now += TIMING.clip;
  await b.tick(now);
  now += TIMING.vote;
  await b.tick(now);
  assert.equal(b.phase, 'verdict');
  assert.equal(b.duel!.winner, 'challenger');

  now += TIMING.verdict;
  await b.tick(now);
  assert.equal(b.phase, 'duel');
  assert.equal(b.duel!.holder.userId, 'u2');
  now += TIMING.reminder;
  await b.tick(now);
  now += TIMING.clip;
  await b.tick(now);
  now += TIMING.vote;
  await b.tick(now);
  assert.equal(b.duel!.winner, 'holder');
  now += TIMING.verdict;
  await b.tick(now);
  assert.equal(b.roundWinner, 'u2');
  now += TIMING.verdict;
  await b.tick(now);
}
assert.equal(b.phase, 'results');
assert.equal(b.crowns.get('u2'), 3);
assert.deepEqual(b.longestHold, { userId: 'u2', count: 2 });
assert.deepEqual(b.closest, { winnerId: 'u2', loserId: 'u1', votes: [2, 0] });
assert.equal(b.upset, null);
assert.equal(b.setlist.length, 9);
assert.equal(ended, 1);
assert.equal(played.length, 12);

const cut = new AuxBattle('u1', audio);
cut.sit(seat('u1'));
cut.sit(seat('u2'));
cut.start(0);
cut.pick('u1', track('a'), 0);
cut.pick('u2', track('b'), 0);
await cut.tick(1);
alive = false;
await cut.tick(2);
assert.equal(cut.phase, 'results');

assert.deepEqual(parseLrc('[ti:x]\n[00:12.50][01:02.00]la\n[00:05]do'), [{ t: 5, text: 'do' }, { t: 12.5, text: 'la' }, { t: 62, text: 'la' }]);
assert.equal(cleanTitle('Titre (Official Video) [HD]'), 'Titre');
assert.deepEqual(normalizeFilter({ preset: '__proto__', bass: 99, treble: Number.NaN }), { preset: null, bass: 6, treble: 0 });
assert.ok(Math.abs(filterSpeed({ preset: 'slowed', bass: 0, treble: 0 }) - 0.85) < 1e-9);
assert.ok(buildFilters({ preset: 'metal', bass: -6, treble: 6 }).equalizer!.every((x) => x.gain >= -0.25 && x.gain <= 1));
const karaoke = parseWordFile("version: '1.0'\nmetadata:\n  title: X\nlines:\n- text: it's so\n  start_ms: 1000\n  end_ms: 2000\n  words:\n  - text: 'it''s '\n    start_ms: 1000\n  - text: so\n    start_ms: 1500\n- text: fin\n  start_ms: 3000\n  end_ms: 3500\n");
assert.deepEqual(karaoke[0], { t: 1, end: 2, text: "it's so", words: [{ t: 1, text: "it's " }, { t: 1.5, text: 'so' }] });
assert.deepEqual(karaoke[1], { t: 3, end: 3.5, text: 'fin' });
const spread = spreadWords([{ t: 10, text: 'un deux trois' }, { t: 11, text: '' }]);
assert.equal(spread[0].words!.length, 3);
assert.ok(spread[0].words![2].t < 11 && spread[0].end! <= 11);
assert.equal(lineAt(spread, 9), -1);
assert.equal(lineAt(spread, 10.5), 0);
console.log('OK duels, paroles et filtres');
process.exit(0);
