export interface Settings { difficulty: 0 | 1 | 2; snap: boolean; vignette: boolean; left: boolean; music: number; aim: boolean; swordTilt: number; seated: boolean; shieldArm: boolean; }
export interface Save { shield: boolean; bow: boolean; best: number; beaten: boolean; settings: Settings; }
const KEY = 'colosseum-fighter-1';
export const fresh = (): Save => ({ shield: false, bow: false, best: 0, beaten: false, settings: { difficulty: 1, snap: true, vignette: true, left: false, music: 0.5, aim: true, swordTilt: 1, seated: false, shieldArm: false } });
export function load(): Save { const f = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (s) return { ...f, ...s, settings: { ...f.settings, ...s.settings } }; } catch { /* private mode or blocked storage */ } return f; }
export function store(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* the game still works, it just forgets */ } }
