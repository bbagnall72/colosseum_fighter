import type { BufferGeometry, Vector3 } from 'three';
import type { PartOpts, Tint } from '../core/kit';

/** What a look can use to add scenery. `spot` turns an angle, a distance and a height into a place. */
export interface Decor { add(g: BufferGeometry, o: PartOpts, color: string): void; block(x: number, z: number, r: number): void; spot(a: number, r: number, y?: number): Vector3; rnd(): number; R: number; H: number; }
export interface Theme {
  id: string; name: string; blurb: string; tune: number;
  floor: string; wall: string; trim: string; trimColor: string; wallColor: string; floorColor: string;
  sky: [string, string, string]; sunDir: [number, number, number]; sun: string; sunPower: number; hemi: [string, string, number]; env: number; fog: [string, number];
  clouds: number; cloudColor: string; stars: number;
  crowd: string[]; crowdCaps?: boolean; banner: string; portal: [string, string]; seats: string;
  /** Baked light pools: x, y, z, strength. Colour comes from lampColor. */
  lampColor?: string; dust: string; tint?: Tint;
  /** Colour of the glowing cracks in the ash floor. */
  cracks?: [number, number, number];
  /** Colour of the bath water. */
  water?: string;
  /** Extra scenery for this look, added after the arena's own props. */
  decor?: (d: Decor) => void;
}

export const THEMES: Theme[] = [
  { id: 'sand', name: 'Sand Colosseum', blurb: 'Bone gladiators', tune: 1, floor: 'sand', wall: 'sandstone', trim: 'sandstone', trimColor: '#fff2dc', wallColor: '#ffffff', floorColor: '#ffffff', seats: '#e8cfa6',
    sky: ['#2f7fd0', '#9fd0ee', '#f4e3c0'], sunDir: [0.55, 0.75, 0.35], sun: '#fff0cf', sunPower: 3.1, hemi: ['#bfe0ff', '#c79a62', 0.55], env: 0.5, fog: ['#ecdcbc', 0.006], clouds: 0.55, cloudColor: '#ffffff', stars: 0,
    crowd: ['#c8432f', '#e9d9b8', '#d99a35', '#7a4a8a', '#3b6f9a', '#f3ead2'], banner: '#b3261c', portal: ['#ffcf6a', '#d9691e'], dust: '#e0c08a' },
  { id: 'bamboo', name: 'Bamboo Sky Court', blurb: 'Flying wooden beasts', tune: 2, floor: 'planks', wall: 'bamboo', trim: 'planks', trimColor: '#f0d2a0', wallColor: '#ffffff', floorColor: '#fff0d8', seats: '#d9b877',
    sky: ['#4a93c9', '#b9dcd8', '#fbe6cf'], sunDir: [-0.5, 0.62, -0.45], sun: '#ffe6bd', sunPower: 2.8, hemi: ['#cfeaff', '#b89a5a', 0.6], env: 0.5, fog: ['#dcebe2', 0.012], clouds: 0.8, cloudColor: '#fff8ee', stars: 0,
    crowd: ['#3f8f6b', '#f1e4c4', '#d9823a', '#b93f4a', '#2f6f8f', '#e6c25a'], banner: '#2f8a6a', portal: ['#c9ffb0', '#2f9a78'], dust: '#e6d3a5' },
  { id: 'mushroom', name: 'Mushroom Ruins', blurb: 'Healers join the fight', tune: 3, floor: 'forest', wall: 'mossy', trim: 'mossy', trimColor: '#e6f2e6', wallColor: '#e8f4f0', floorColor: '#dcefe6', seats: '#8fa39a',
    sky: ['#1a2a5c', '#3f6f8c', '#e59a7a'], sunDir: [0.6, 0.42, -0.5], sun: '#ffb98a', sunPower: 2.8, hemi: ['#a8d4f6', '#6a9a78', 2.3], env: 0.9, fog: ['#5b7f8c', 0.016], clouds: 0.6, cloudColor: '#f2b6a4', stars: 0.35,
    crowd: ['#d8433f', '#f0a13c', '#7b5fd0', '#3fb6a8', '#e8dcc4'], crowdCaps: true, banner: '#6b4bb5', portal: ['#a6ffcf', '#5a3fd0'], lampColor: '#4de6c8', dust: '#9fc7a0' },
  { id: 'bath', name: 'Royal Bathhouse', blurb: 'Rolling toilets', tune: 4, floor: 'tiles', wall: 'marble', trim: 'marble', trimColor: '#fff6e4', wallColor: '#f6fbff', floorColor: '#ffffff', seats: '#e6eaf0',
    sky: ['#3a8fd6', '#a8dcf2', '#ffffff'], sunDir: [-0.45, 0.8, 0.4], sun: '#ffffff', sunPower: 2.7, hemi: ['#e4f4ff', '#a8c8d0', 0.65], env: 0.7, fog: ['#e2f2f8', 0.008], clouds: 0.7, cloudColor: '#ffffff', stars: 0,
    crowd: ['#ffffff', '#8fd0e6', '#f2b6c4', '#f6e08a', '#a8a0e0'], banner: '#1f7fa8', portal: ['#c9f4ff', '#2f7fd0'], dust: '#dfeef2' },
  { id: 'night', name: 'Night Colosseum', blurb: 'Everything, and the Golden Throne', tune: 5, floor: 'ash', wall: 'basalt', trim: 'basalt', trimColor: '#e6d8f0', wallColor: '#e8dcf2', floorColor: '#ffffff', seats: '#6a5f78',
    sky: ['#0a0a22', '#2b1a48', '#a8402a'], sunDir: [-0.4, 0.7, -0.5], sun: '#a9bcff', sunPower: 2.6, hemi: ['#a09ae6', '#e07a50', 3.0], env: 1.0, fog: ['#3a1f38', 0.012], clouds: 0.5, cloudColor: '#6a3550', stars: 1,
    crowd: ['#7a2f3a', '#4a3f7a', '#a85a2a', '#c9b48a', '#2f4a6a'], banner: '#8a1626', portal: ['#ffb14a', '#c01f2f'], lampColor: '#ff8a34', dust: '#8a7080' },
];
export const HUB: Theme = { ...THEMES[0], id: 'hub', name: "Gladiators' Hall", blurb: '', tune: 0, floor: 'marble', wall: 'sandstone', trim: 'marble', floorColor: '#e9d8bc', sky: ['#24508f', '#e0a878', '#ffd9a0'], sunDir: [0.5, 0.62, 0.5], sun: '#ffd9a0', sunPower: 2.8, clouds: 0.65, cloudColor: '#ffe3c8', lampColor: '#ffa64a' };
