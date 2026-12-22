import type { Gear } from '../game/looks';

export interface Settings { difficulty: 0 | 1 | 2; snap: boolean; vignette: boolean; left: boolean; music: number; aim: boolean; swordTilt: number; seated: boolean; shieldArm: boolean; }
export interface Save { shield: boolean; bow: boolean; best: number; beaten: boolean; gear: Gear; /** Letters of the weapon sets that were won. */ won: string; /** How often each arena was entered. */ visits: number[]; settings: Settings; }
const KEY = 'colosseum-fighter-1';
export const fresh = (): Save => ({ shield: false, bow: false, best: 0, beaten: false, gear: { sword: 'a', shield: 'a', bow: 'a' }, won: 'a', visits: [0, 0, 0, 0, 0], settings: { difficulty: 1, snap: true, vignette: true, left: false, music: 0.5, aim: true, swordTilt: 1, seated: false, shieldArm: false } });
export function load(): Save { const f = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (s) return { ...f, ...s, gear: { ...f.gear, ...s.gear }, settings: { ...f.settings, ...s.settings } }; } catch { /* private mode or blocked storage */ } return f; }
export function store(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* the game still works, it just forgets */ } }
