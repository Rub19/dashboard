import { profileCard, profileStats, StoredMatch } from '../src/modules/riot/riotService.js';

let fail = 0;
const ok = (c: boolean, n: string) => {
  console.log(`  ${c ? '✅' : '❌'} ${n}`);
  if (!c) fail++;
};

const player = (puuid: string, agent: string, agentId: string, k: number, d: number, hs: number, bs: number, score: number) => ({
  puuid, name: 'P', tag: 'T', team: 'Red', agent, agentId, tier: 21, score, kills: k, deaths: d, assists: 0, hs, bs, ls: 0, dmg: 0,
});
const match = (me: ReturnType<typeof player>, lengthSec: number): StoredMatch => ({
  id: Math.random().toString(), map: 'Ascent', mapId: '', mode: 'competitive', startedAt: null, lengthSec,
  teams: { Red: { won: true, rounds: 13 }, Blue: { won: false, rounds: 7 } },
  players: [me, player('other', 'Sage', 'sage', 5, 5, 1, 1, 1000)],
  rounds: Array.from({ length: 20 }, () => ({ winner: 'Red', plant: '', defuse: '' })),
  kills: [],
});

const matches = [
  match(player('me', 'Jett', 'jett', 20, 10, 10, 10, 4000), 1800),
  match(player('me', 'Jett', 'jett', 10, 10, 5, 15, 2000), 1800),
  match(player('me', 'Omen', 'omen', 0, 10, 0, 0, 0), 3600),
];
const s = profileStats('me', matches);
ok(s.games === 3, '3 parties comptées');
ok(s.seconds === 7200, 'temps cumulé');
ok(Math.abs((s.kd ?? 0) - 1) < 1e-9, 'K/D = 30/30');
ok(Math.round(s.hs ?? 0) === 38, 'HS% = 15/40');
ok(Math.round(s.acs ?? 0) === 100, 'ACS moyen = (200+100+0)/3');
ok(s.main?.id === 'jett', 'main = agent le plus joué');

const dm = { ...match(player('me', 'Reyna', 'reyna', 40, 20, 30, 10, 9000), 600), mode: 'deathmatch', rounds: [] };
ok(profileStats('me', [...matches, dm]).games === 3, 'combat à mort ignoré');

const empty = profileStats('me', []);
ok(empty.games === 0 && empty.kd === null && empty.main === null, 'aucune partie : valeurs vides');

const card = profileCard(null, {
  puuid: 'me', name: 'Mufaro', tag: 'vxug', region: 'eu', tier: 21, card: 'c1', level: 120,
  mmr: { tier: 21, rr: 45, peakTier: 24, seasons: [{ wins: 30, games: 60 }, { wins: 32, games: 60 }] },
}, s, '42');
const root = card.components[0]!;
const json = JSON.stringify(card);
ok(root.type === 17 && root.components[0]!.type === 12, 'conteneur avec carte joueur en tête');
ok((root.components[1] as any).accessory?.media?.url.includes('/agents/jett/fullportrait.png'), 'illustration du main à droite');
ok(json.includes('Mufaro#vxug') && json.includes('45 RR') && json.includes('Immortel 1'), 'Riot ID, RR et pic');
ok(json.includes('**52 %**') && json.includes('**120**'), 'victoires et matchs classés');
ok(json.includes('**2 h**') && json.includes('**1.00**') && json.includes('**100**'), 'temps, K/D, ACS');

const bare = JSON.stringify(profileCard(null, { puuid: 'x', name: 'A', tag: 'B', region: 'eu', tier: 0, card: '' }, empty, '1'));
ok(!bare.includes('"type":12') && bare.includes('—'), 'compte vide : pas de carte, tirets');

console.log(fail === 0 ? '\nTout est bon' : `\n${fail} échec(s)`);
process.exit(fail ? 1 : 0);
