export type GameState = 'START' | 'PLAYING' | 'PAUSED' | 'GAMEOVER';

export type EnemyType = 'BASIC' | 'FAST' | 'HEAVY';

export interface Achievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  icon: string;
}

export interface GameStats {
  score: number;
  level: number;
  lives: number;
  kills: number;
  shieldsCollected: number;
}

export const ACHIEVEMENTS_LIST: Achievement[] = [
  { id: 'first_blood', title: '第一滴血', description: '击落第一架敌机', unlocked: false, icon: 'Target' },
  { id: 'survivor', title: '生存者', description: '达到第3关', unlocked: false, icon: 'Shield' },
  { id: 'sharpshooter', title: '神枪手', description: '累计击落50架敌机', unlocked: false, icon: 'Crosshair' },
  { id: 'shield_master', title: '护盾大师', description: '累计收集3个能量护盾', unlocked: false, icon: 'Zap' },
  { id: 'elite_pilot', title: '精英飞行员', description: '得分超过5000分', unlocked: false, icon: 'Trophy' },
];
