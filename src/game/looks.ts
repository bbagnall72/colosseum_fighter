/* Which designs the game uses. The options are the letters on the design sheets; 'a' is the first look of each. */

/** Letters of the looks that can walk in, one entry per arena. With several letters, each fighter picks one and the brutes take turns. */
export interface Looks { fighters: string[]; brutes: string[]; /** Arena looks, in the order they are shown on repeat visits. */ arenas: string[]; }
export const LOOKS_IN_USE: Looks = {
  fighters: ['a', 'ad', 'c', 'b', 'abcd'],
  brutes: ['a', 'a', 'b', 'a', 'cd'],
  arenas: ['abc', 'abc', 'abc', 'abc', 'abc'],
};
/** The letters of the weapons in the player's hands. */
export interface Gear { sword: string; shield: string; bow: string; }
