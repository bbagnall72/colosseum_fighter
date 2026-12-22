import type { EnemyType } from '../enemies/creatures';

export interface Wave { foes: EnemyType[]; max: number; reward?: 'shield'; hint?: string; /** Picture of the controller to show with the hint. */ pic?: 'switch' | 'bow'; }
/** Five arenas, three waves each. `max` limits how many are alive at once; the rest follow through the gates. */
export const WAVES: Wave[][] = [
  [
    { foes: ['club', 'club', 'sword'], max: 2, hint: 'Swing hard to hit.\nHold your sword across to parry.' },
    { foes: ['club', 'sword', 'club', 'axe'], max: 3, reward: 'shield' },
    { foes: ['sword', 'toilet', 'club', 'brute'], max: 3, hint: 'Porcelain is armour!\nHit the head when it pops out.' },
  ],
  [
    { foes: ['sky', 'sky', 'sky'], max: 2, hint: 'Put your hand on the string, hold the trigger,\npull back, and let go.', pic: 'bow' },
    { foes: ['sky', 'sky', 'club', 'sky'], max: 4, hint: 'Your shield stops darts.' },
    { foes: ['sky', 'gentleman', 'sky', 'sky', 'sword', 'sky', 'sky'], max: 5, hint: 'A gentleman has come to watch.\nAim for the top hat!' },
  ],
  [
    { foes: ['club', 'sword', 'healer'], max: 3, hint: 'The mushroom healer mends the others.\nStop it first!' },
    { foes: ['axe', 'healer', 'swamp', 'wasp', 'wasp'], max: 5, hint: 'Something green lives in that toilet.' },
    { foes: ['brute', 'healer', 'swamp', 'sword', 'toadstool', 'swamp'], max: 5 },
  ],
  [
    { foes: ['toilet', 'toilet'], max: 1, hint: 'Welcome to their home.\nOnly the heads can be hurt.' },
    { foes: ['toilet', 'sword', 'gentleman', 'club'], max: 4, hint: 'Your shield stops lasers.' },
    { foes: ['toilet', 'puffer', 'gentleman', 'hermit', 'toilet', 'puffer'], max: 5 },
  ],
  [
    { foes: ['axe', 'pilot', 'brute', 'stump', 'pilot', 'axe'], max: 5 },
    { foes: ['gladiator', 'wasp', 'sword', 'gladiator', 'healer', 'puffer', 'brute', 'pilot'], max: 6 },
    { foes: ['king', 'club', 'pilot', 'club', 'gladiator', 'sky', 'axe'], max: 4, hint: 'The Golden Throne has arrived!' },
  ],
];
