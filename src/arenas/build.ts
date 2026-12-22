import { Arena } from './arena';
import { HUB, Theme, THEMES } from './themes';

const G = 1.05;
/** A fighting arena: enter from the south, enemies come through the two side gates, leave through the north doors. */
export const makeArena = (i: number, look: Theme = THEMES[i]) => new Arena(look, 12.5, [{ a: 0, kind: 'exit', theme: i + 1 < THEMES.length ? i + 1 : 0 }, { a: G, kind: 'gate' }, { a: -G, kind: 'gate' }, { a: Math.PI, kind: 'entrance' }]);
/** The hall where the player picks an arena: one doorway per arena, fanned out in front. */
export const makeHub = () => new Arena(HUB, 7.6, THEMES.map((_, i) => ({ a: (i - 2) * 0.62, kind: 'portal' as const, theme: i })), true);
