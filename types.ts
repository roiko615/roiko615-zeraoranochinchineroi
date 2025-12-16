export enum Role {
  WEREWOLF = 'WEREWOLF', // 性病菌
  VILLAGER = 'VILLAGER', // スケベ村人
  SEER = 'SEER', // 検査キット (占い師)
  MEDIUM = 'MEDIUM', // 死体STD検査キット (霊媒師)
  KNIGHT = 'KNIGHT', // 絶倫ゴムマン (騎士)
  MADMAN = 'MADMAN', // ノーゴム中毒狂 (狂人)
}

export enum Team {
  VILLAGER = 'VILLAGER',
  WEREWOLF = 'WEREWOLF',
}

export interface Player {
  id: string;
  name: string;
  role: Role;
  isAlive: boolean;
  isProtected: boolean; // For the current night
}

export enum GamePhase {
  SETUP = 'SETUP',
  NIGHT_TRANSITION = 'NIGHT_TRANSITION',
  NIGHT_ACTION = 'NIGHT_ACTION',
  MORNING_REPORT = 'MORNING_REPORT',
  DAY_DISCUSSION = 'DAY_DISCUSSION',
  VOTING = 'VOTING',
  GAME_OVER = 'GAME_OVER',
}

export interface NightLog {
  targetId: string | null;
  actorId: string;
  actionType: 'INFECT' | 'PROTECT' | 'INSPECT' | 'MEDIUM_CHECK';
}

export interface GameState {
  phase: GamePhase;
  players: Player[];
  dayCount: number;
  nightLogs: NightLog[];
  lastKilledName: string | null;
  winner: Team | null;
  morningMessage: string | null;
  currentTurnPlayerId: string | null; // For passing device
}