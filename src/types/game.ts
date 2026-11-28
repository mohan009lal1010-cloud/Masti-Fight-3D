export type CharacterId =
  | 'husband'
  | 'wife'
  | 'boyfriend'
  | 'girlfriend'
  | 'brother'
  | 'sister'
  | 'boss'
  | 'employee'
  | 'young_boy';

export type ArenaId =
  | 'indian_home'
  | 'garden'
  | 'playground'
  | 'office'
  | 'fun_arena';

export type GameMode = 'offline_vs' | 'arcade' | 'multiplayer_preview';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type FighterAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'attack1'
  | 'attack2'
  | 'attack3'
  | 'block'
  | 'dodge'
  | 'hit'
  | 'ko'
  | 'victory';

export interface CharacterColors {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  accent: string;
  shoes: string;
}

export interface CharacterProfile {
  id: CharacterId;
  name: string;
  hindiTag: string;
  category: string;
  matchedArena: ArenaId;
  power: number;
  speed: number;
  agility: number;
  scale: number;
  comedyPhrases: string[];
  colors: CharacterColors;
  accessory:
    | 'mustache_glasses'
    | 'belan_bun'
    | 'cap_shades'
    | 'scarf_ponytail'
    | 'headband_spiky'
    | 'pigtails_ribbon'
    | 'tie_briefcase'
    | 'crooked_tie_id'
    | 'propeller_backpack';
}

export interface ArenaProfile {
  id: ArenaId;
  name: string;
  subtitle: string;
  categoryLabel: string;
  skyColor: string;
  fogColor: string;
  accentColor: string;
  groundColor: string;
  isIndoor: boolean;
}

export interface JoystickVector {
  x: number;
  y: number;
  magnitude: number;
}

export interface ActionInputState {
  run: boolean;
  block: boolean;
}

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  joystickDeadZone: number;
  cameraCloseness: 'close' | 'medium';
  sfxMuted: boolean;
  musicMuted: boolean;
}

export interface MatchHudState {
  p1Health: number;
  p2Health: number;
  p1MaxHealth: number;
  p2MaxHealth: number;
  p1Combo: number;
  p2Combo: number;
  p1State: FighterAnimState;
  p2State: FighterAnimState;
  dodgeCooldownRatio: number;
  roundTimeLeft: number;
  winner: 'p1' | 'p2' | 'draw' | null;
  calloutText: string | null;
  calloutId: number;
}
