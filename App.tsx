import { useState } from 'react';
import { SetupScreen } from './components/SetupScreen';
import { NightPhase } from './components/NightPhase';
import { Button } from './components/Button';
import { GamePhase, GameState, Player, Role, Team, NightLog } from './types';
import { getRolesForCount, ROLE_INFO } from './constants';
import { generateMorningReport } from './services/geminiService';
import { playSound } from './services/soundService';
import { RefreshCcw, Skull, Sun, Moon } from 'lucide-react';

const shuffleArray = <T,>(array: T[]): T[] => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};

export default function App() {
  const [state, setState] = useState<GameState>({
    phase: GamePhase.SETUP,
    players: [],
    dayCount: 0,
    nightLogs: [],
    lastKilledName: null,
    winner: null,
    morningMessage: null,
    currentTurnPlayerId: null,
  });

  const [isLoadingReport, setIsLoadingReport] = useState(false);

  const startGame = (names: string[]) => {
    // Generate roles based on the number of players
    const roles = getRolesForCount(names.length);
    const shuffledRoles = shuffleArray(roles);
    
    const newPlayers: Player[] = names.map((name, index) => ({
      id: `p-${index}`,
      name,
      role: shuffledRoles[index],
      isAlive: true,
      isProtected: false,
    }));

    setState(prev => ({
      ...prev,
      phase: GamePhase.NIGHT_TRANSITION,
      players: newPlayers,
      dayCount: 1,
      nightLogs: [],
      currentTurnPlayerId: newPlayers[0].id,
    }));
  };

  const nextTurn = () => {
    const alivePlayers = state.players.filter(p => p.isAlive);
    const currentIndex = alivePlayers.findIndex(p => p.id === state.currentTurnPlayerId);
    
    if (currentIndex < alivePlayers.length - 1) {
      // Next player
      setState(prev => ({
        ...prev,
        currentTurnPlayerId: alivePlayers[currentIndex + 1].id,
        phase: GamePhase.NIGHT_TRANSITION,
      }));
    } else {
      // Night over, resolve results
      resolveNight();
    }
  };

  const resolveNight = async () => {
    setIsLoadingReport(true);
    setState(prev => ({ ...prev, phase: GamePhase.MORNING_REPORT }));

    const logs = state.nightLogs;
    const protectLog = logs.find(l => l.actionType === 'PROTECT');
    const infectLog = logs.find(l => l.actionType === 'INFECT');

    let deadPlayerId: string | null = null;
    let protectedPlayerName: string | null = null;

    if (infectLog && infectLog.targetId) {
      const isGuarded = protectLog && protectLog.targetId === infectLog.targetId;
      if (!isGuarded) {
        deadPlayerId = infectLog.targetId;
      } else {
        const p = state.players.find(pl => pl.id === protectLog.targetId);
        protectedPlayerName = p ? p.name : null;
      }
    }

    let updatedPlayers = [...state.players];
    let killedName = null;

    if (deadPlayerId) {
      updatedPlayers = updatedPlayers.map(p => 
        p.id === deadPlayerId ? { ...p, isAlive: false } : p
      );
      const deadP = state.players.find(p => p.id === deadPlayerId);
      killedName = deadP ? deadP.name : null;
    }

    // Generate flavor text (Now uses local templates instead of Gemini)
    const message = await generateMorningReport(killedName, state.dayCount, protectedPlayerName);

    // Play appropriate sound
    if (killedName) {
      playSound('death');
    } else {
      playSound('morning');
    }

    setState(prev => ({
      ...prev,
      players: updatedPlayers,
      lastKilledName: killedName,
      morningMessage: message,
      phase: GamePhase.MORNING_REPORT,
    }));
    setIsLoadingReport(false);
    
    checkWinCondition(updatedPlayers);
  };

  const checkWinCondition = (currentPlayers: Player[]) => {
    const aliveWolves = currentPlayers.filter(p => p.isAlive && p.role === Role.WEREWOLF).length;
    const others = currentPlayers.filter(p => p.isAlive && p.role !== Role.WEREWOLF).length;

    let winner: Team | null = null;
    if (aliveWolves === 0) {
      winner = Team.VILLAGER;
    } else if (aliveWolves >= others) {
      winner = Team.WEREWOLF;
    }

    if (winner) {
      setState(prev => ({ ...prev, winner, phase: GamePhase.GAME_OVER }));
      playSound('win');
    }
  };

  const handleNightAction = (log: NightLog) => {
    setState(prev => ({
      ...prev,
      nightLogs: [...prev.nightLogs, log],
      // Phase transition is handled by nextTurn() called from NightPhase component
    }));
  };

  const handleVote = (targetId: string) => {
    const updatedPlayers = state.players.map(p => 
      p.id === targetId ? { ...p, isAlive: false } : p
    );
    
    const executedPlayer = state.players.find(p => p.id === targetId);
    
    if (executedPlayer) {
      playSound('death');
    }

    // Check if game over immediately
    const wolves = updatedPlayers.filter(p => p.isAlive && p.role === Role.WEREWOLF).length;
    const others = updatedPlayers.filter(p => p.isAlive && p.role !== Role.WEREWOLF).length;

    let winner = null;
    let nextPhase = GamePhase.NIGHT_TRANSITION;

    if (wolves === 0) {
        winner = Team.VILLAGER;
        nextPhase = GamePhase.GAME_OVER;
        playSound('win');
    } else if (wolves >= others) {
        winner = Team.WEREWOLF;
        nextPhase = GamePhase.GAME_OVER;
        playSound('win');
    }

    // Reset for next night
    const nextTurnId = updatedPlayers.find(p => p.isAlive)?.id || null;

    setState(prev => ({
        ...prev,
        players: updatedPlayers,
        winner,
        phase: nextPhase,
        dayCount: prev.dayCount + 1,
        nightLogs: [], // Clear logs
        lastKilledName: executedPlayer ? `${executedPlayer.name} (処刑)` : null,
        currentTurnPlayerId: nextTurnId,
        morningMessage: null
    }));
  };

  const getAlivePlayers = () => state.players.filter(p => p.isAlive);

  // --- RENDERERS ---

  if (state.phase === GamePhase.SETUP) {
    return <SetupScreen onStartGame={startGame} />;
  }

  if (state.phase === GamePhase.GAME_OVER) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-gray-900 text-white p-4">
        <h1 className="text-4xl font-bold mb-4 neon-text text-center">
            {state.winner === Team.VILLAGER ? "村人陣営の勝利！🎉" : "人狼陣営の勝利...🐺"}
        </h1>
        <p className="mb-8 text-xl">性病の脅威は{state.winner === Team.VILLAGER ? "去りました" : "村を覆い尽くしました"}。</p>
        
        <div className="w-full max-w-md bg-gray-800 rounded-lg p-4 mb-6">
            <h3 className="text-lg font-bold mb-2 border-b border-gray-700 pb-2">結果一覧</h3>
            {state.players.map(p => (
                <div key={p.id} className="flex justify-between items-center py-2">
                    <span className={!p.isAlive ? "text-gray-500 line-through" : "text-white"}>{p.name}</span>
                    <span className={`${ROLE_INFO[p.role].color} font-bold`}>{ROLE_INFO[p.role].name}</span>
                </div>
            ))}
        </div>

        <Button onClick={() => window.location.reload()}>タイトルに戻る</Button>
      </div>
    );
  }

  if (state.phase === GamePhase.NIGHT_TRANSITION) {
      const currentPlayer = state.players.find(p => p.id === state.currentTurnPlayerId);
      if(!currentPlayer) return <div>Error</div>;

      return (
          <div className="flex flex-col items-center justify-center min-h-screen bg-black p-6">
              <Moon size={64} className="text-purple-500 mb-6 animate-pulse" />
              <h2 className="text-2xl font-bold text-white mb-4">夜の行動</h2>
              <p className="text-gray-400 mb-8 text-center">
                  端末を <span className="text-yellow-400 font-bold text-xl">{currentPlayer.name}</span> さんに渡してください。
              </p>
              <Button 
                onClick={() => setState(prev => ({ ...prev, phase: GamePhase.NIGHT_ACTION }))}
                className="w-full max-w-xs"
              >
                  私が {currentPlayer.name} です
              </Button>
          </div>
      );
  }

  if (state.phase === GamePhase.NIGHT_ACTION) {
      const currentPlayer = state.players.find(p => p.id === state.currentTurnPlayerId);
      if(!currentPlayer) return <div>Error</div>;
      
      const deadIds = state.players.filter(p => !p.isAlive).map(p => p.id);

      return (
          <NightPhase 
            currentPlayer={currentPlayer}
            allPlayers={state.players}
            onAction={handleNightAction}
            onNext={nextTurn}
            deadPlayersIds={deadIds}
          />
      );
  }

  if (state.phase === GamePhase.MORNING_REPORT) {
      return (
          <div className="flex flex-col items-center min-h-screen bg-gray-900 text-white p-6">
              <Sun size={64} className="text-orange-500 mb-6 animate-bounce" />
              <h2 className="text-3xl font-bold mb-4 neon-text">朝が来ました</h2>
              
              <div className="bg-gray-800 p-6 rounded-lg border border-pink-500/50 shadow-lg max-w-lg w-full mb-6">
                  {isLoadingReport ? (
                      <div className="flex items-center justify-center space-x-2 text-pink-400">
                          <RefreshCcw className="animate-spin" />
                          <span>GMが状況を確認中...</span>
                      </div>
                  ) : (
                      <>
                        <p className="text-lg leading-relaxed whitespace-pre-wrap">{state.morningMessage}</p>
                        {state.lastKilledName && (
                            <div className="mt-4 p-3 bg-red-900/30 border border-red-500 rounded text-center">
                                <span className="text-red-400 font-bold text-xl">💀 {state.lastKilledName} OUT</span>
                            </div>
                        )}
                      </>
                  )}
              </div>

              {!isLoadingReport && (
                  <Button onClick={() => setState(prev => ({ ...prev, phase: GamePhase.DAY_DISCUSSION }))} className="w-full max-w-md">
                      議論を開始する 🗣️
                  </Button>
              )}
          </div>
      );
  }

  if (state.phase === GamePhase.DAY_DISCUSSION) {
      return (
          <div className="flex flex-col items-center min-h-screen bg-gray-900 text-white p-4">
              <div className="text-center mb-6">
                  <h2 className="text-2xl font-bold text-cyan-400 neon-text">議論フェーズ</h2>
                  <p className="text-sm text-gray-400">制限時間: 5〜10分推奨</p>
                  <p className="text-xs text-gray-500 mt-2">「誰が性病持ちだ！？」<br/>「俺は陰性だ！」<br/>などと話し合ってください。</p>
              </div>

              <div className="grid grid-cols-2 gap-3 w-full max-w-lg mb-8">
                  {state.players.map(p => (
                      <div key={p.id} className={`p-3 rounded border ${p.isAlive ? 'border-gray-600 bg-gray-800' : 'border-red-900 bg-red-900/20 opacity-60'}`}>
                          <div className="flex items-center justify-between">
                            <span className="font-bold">{p.name}</span>
                            {!p.isAlive && <Skull size={16} className="text-red-500"/>}
                          </div>
                          <div className="text-xs text-gray-500 mt-1">{p.isAlive ? '生存' : '死亡'}</div>
                      </div>
                  ))}
              </div>

              <Button onClick={() => setState(prev => ({ ...prev, phase: GamePhase.VOTING }))} className="w-full max-w-md" variant="danger">
                  投票へ進む (処刑)
              </Button>
          </div>
      );
  }

  if (state.phase === GamePhase.VOTING) {
      const alivePlayers = getAlivePlayers();
      return (
          <div className="flex flex-col items-center min-h-screen bg-gray-900 text-white p-4">
              <h2 className="text-2xl font-bold text-red-500 mb-2 neon-text">投票・処刑</h2>
              <p className="mb-6 text-gray-300 text-center">
                  議論の結果、最も怪しい人物を選んでください。<br/>
                  (クリックで即処刑となります)
              </p>

              <div className="grid grid-cols-1 gap-3 w-full max-w-md">
                  {alivePlayers.map(p => (
                      <Button 
                        key={p.id} 
                        onClick={() => handleVote(p.id)}
                        variant="secondary"
                        className="flex justify-between items-center"
                      >
                          <span>{p.name}</span>
                          <span className="text-xs bg-red-600 px-2 py-1 rounded text-white">処刑する</span>
                      </Button>
                  ))}
              </div>
          </div>
      );
  }

  return <div>Unknown Phase</div>;
}