import { randomInt } from 'node:crypto';

export type Cell = '0' | '1' | '2';

const LINES3 = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

export const turnOf = (board: string): '1' | '2' => ([...board].filter((c) => c !== '0').length % 2 === 0 ? '1' : '2');
export const full = (board: string): boolean => !board.includes('0');
const put = (board: string, at: number, who: Cell): string => board.slice(0, at) + who + board.slice(at + 1);

export function playMorpion(board: string, cell: number): string | null {
  return board[cell] === '0' ? put(board, cell, turnOf(board)) : null;
}

export const wonMorpion = (b: string): boolean => LINES3.some(([x, y, z]) => b[x] !== '0' && b[x] === b[y] && b[y] === b[z]);

export const COLS = 7;
export const ROWS = 6;

export function playFour(board: string, col: number): string | null {
  for (let row = ROWS - 1; row >= 0; row--) if (board[row * COLS + col] === '0') return put(board, row * COLS + col, turnOf(board));
  return null;
}

export function wonFour(b: string): boolean {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const who = b[r * COLS + c];
      if (who === '0') continue;
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        let n = 1;
        while (n < 4 && r + dr * n < ROWS && c + dc * n < COLS && c + dc * n >= 0 && b[(r + dr * n) * COLS + c + dc * n] === who) n++;
        if (n === 4) return true;
      }
    }
  }
  return false;
}

export type Hand = 'pierre' | 'feuille' | 'ciseaux';
const BEATS: Record<Hand, Hand> = { pierre: 'ciseaux', feuille: 'pierre', ciseaux: 'feuille' };
export const duel = (a: Hand, b: Hand): 0 | 1 | 2 => (a === b ? 0 : BEATS[a] === b ? 1 : 2);

export const PREFERENCES: Array<[string, string]> = [
  ['Voyager dans le passé', 'Voyager dans le futur'],
  ['Savoir voler', 'Être invisible'],
  ['Vivre sans musique', 'Vivre sans films'],
  ['Toujours avoir trop chaud', 'Toujours avoir trop froid'],
  ['Parler toutes les langues', 'Jouer de tous les instruments'],
  ['Habiter à la mer', 'Habiter à la montagne'],
  ['Ne plus jamais dormir', 'Dormir quinze heures par jour'],
  ['Relire ton livre préféré comme la première fois', 'Rejouer à ton jeu préféré comme la première fois'],
  ['Manger salé toute ta vie', 'Manger sucré toute ta vie'],
  ['Arriver une heure en avance partout', 'Arriver dix minutes en retard partout'],
  ['Connaître la date de la fin du monde', 'Connaître sa cause'],
  ['Avoir un chien qui parle', 'Avoir un chat qui obéit'],
  ['Gagner tous tes duels', 'Gagner toutes tes parties en équipe'],
  ['Vivre un an dans l’espace', 'Vivre un an sous la mer'],
  ['Ne plus utiliser de téléphone', 'Ne plus utiliser d’ordinateur'],
  ['Être célèbre', 'Être riche et inconnu'],
];
export const pickPreference = (): number => randomInt(PREFERENCES.length);
