import { Role, Team } from './types';

export const ROLE_INFO = {
  [Role.WEREWOLF]: {
    name: '性病菌',
    description: '夜に1人を選んで「中出し」して感染死させる。',
    team: Team.WEREWOLF,
    color: 'text-pink-500',
    bgColor: 'bg-pink-900/30',
    icon: '🦠',
  },
  [Role.VILLAGER]: {
    name: 'スケベ村人',
    description: '特殊能力なし。議論で性病菌を探せ。',
    team: Team.VILLAGER,
    color: 'text-blue-400',
    bgColor: 'bg-blue-900/30',
    icon: '🙎‍♂️',
  },
  [Role.SEER]: {
    name: '検査キット',
    description: '夜に1人を検査。「陽性(人狼)」か「陰性」か判別。',
    team: Team.VILLAGER,
    color: 'text-cyan-400',
    bgColor: 'bg-cyan-900/30',
    icon: '🧪',
  },
  [Role.MEDIUM]: {
    name: '死体STD検査キット',
    description: '前夜の死者を検査。「性病死(人狼)」か「ただの死」か判別。',
    team: Team.VILLAGER,
    color: 'text-purple-400',
    bgColor: 'bg-purple-900/30',
    icon: '⚰️',
  },
  [Role.KNIGHT]: {
    name: '絶倫ゴムマン',
    description: '夜に1人をゴムでガード。中出しを防ぐ。自分は守れない。',
    team: Team.VILLAGER,
    color: 'text-green-400',
    bgColor: 'bg-green-900/30',
    icon: '🛡️',
  },
  [Role.MADMAN]: {
    name: 'ノーゴム中毒狂',
    description: '人狼陣営。能力なしだが、検査キットを騙って場を乱す。',
    team: Team.WEREWOLF,
    color: 'text-orange-400',
    bgColor: 'bg-orange-900/30',
    icon: '🤪',
  },
};

export const getRolesForCount = (count: number): Role[] => {
  const roles: Role[] = [];

  // 基本構成 (必ず入る)
  roles.push(Role.WEREWOLF);
  roles.push(Role.SEER);

  // 5人以上で騎士(ゴムマン)追加
  if (count >= 5) {
    roles.push(Role.KNIGHT);
  }

  // 6人以上で狂人と霊媒追加 (デフォルト構成)
  if (count >= 6) {
    roles.push(Role.MADMAN);
    roles.push(Role.MEDIUM);
  }

  // 7人以上で人狼2匹目
  if (count >= 7) {
    roles.push(Role.WEREWOLF);
  }
  
  // 11人以上で人狼3匹目
  if (count >= 11) {
    roles.push(Role.WEREWOLF);
  }

  // 残りは村人で埋める
  while (roles.length < count) {
    roles.push(Role.VILLAGER);
  }

  // もしロジックの都合で多くなりすぎたらカット（通常はwhileで調整されるため不要だが念のため）
  return roles.slice(0, count);
};
