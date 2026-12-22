import type { EnemyType } from '../enemies/creatures';

export interface Wave { foes: EnemyType[]; max: number; reward?: 'shield' | 'bow'; hint?: string; }
/** Five arenas, three waves each. `max` limits how many are alive at once; the rest follow through the gates. */
export const WAVES: Wave[][] = [
  [
    { foes: ['club', 'club', 'sword'], max: 2, hint: 'Swing hard to hit.\nHold your sword across to parry.' },
    { foes: ['club', 'sword', 'club', 'axe'], max: 3, reward: 'shield' },
    { foes: ['sword', 'club', 'axe', 'sword', 'brute'], max: 3, reward: 'bow', hint: 'Hold your shield toward an attacker to block.' },
  ],
  [
    { foes: ['sky', 'sky', 'sky'], max: 2, hint: 'Take your bow! Hold the trigger at the string,\npull back, and let go.' },
    { foes: ['sky', 'sky', 'club', 'sky'], max: 4, hint: 'Your shield stops darts.' },
    { foes: ['sky', 'sword', 'sky', 'sky', 'axe', 'sky', 'sky'], max: 5 },
  ],
  [
    { foes: ['club', 'sword', 'healer'], max: 3, hint: 'The mushroom healer mends the others.\nStop it first!' },
    { foes: ['axe', 'healer', 'sky', 'axe', 'sky'], max: 5 },
    { foes: ['brute', 'healer', 'sword', 'healer', 'sky', 'sword'], max: 5 },
  ],
  [
    { foes: ['toilet', 'toilet'], max: 1, hint: 'Porcelain is armour.\nHit the head when it pops out!' },
    { foes: ['toilet', 'sword', 'toilet', 'club'], max: 4, hint: 'Your shield stops lasers.' },
    { foes: ['toilet', 'sky', 'toilet', 'healer', 'toilet', 'sky'], max: 5 },
  ],
  [
    { foes: ['axe', 'sky', 'brute', 'healer', 'sky', 'axe'], max: 5 },
    { foes: ['toilet', 'sky', 'sword', 'toilet', 'healer', 'sky', 'sword', 'sky'], max: 6 },
    { foes: ['king', 'club', 'sky', 'club', 'toilet', 'sky', 'axe'], max: 4, hint: 'The Golden Throne has arrived!' },
  ],
];
