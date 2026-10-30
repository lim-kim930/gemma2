import { useState } from 'react';
import { Shield, Zap, Heart, ArrowRight, RotateCcw, Swords, Plus, Sparkles, BookOpen } from 'lucide-react';
import type { BattleState, CraftCard } from './types';
import { playCard, endPlayerTurn, initBattle, BOSS_STAGES } from './engine';

interface BattleViewProps {
  deck: CraftCard[];
  battleState: BattleState;
  setBattleState: (s: BattleState) => void;
  onGoToForge: () => void;
  onUnlockIngredient: (name: string, emoji: string) => void;
}

export function BattleView({
  deck,
  battleState,
  setBattleState,
  onGoToForge,
  onUnlockIngredient,
}: BattleViewProps) {
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>('');

  const boss = battleState.boss;
  const isPlayerTurn = battleState.status === 'player_turn';

  const handlePlayCard = (cardId: string) => {
    if (!isPlayerTurn) return;
    const { nextState, error } = playCard(battleState, cardId);
    if (error) {
      setErrorMessage(error);
      setTimeout(() => setErrorMessage(''), 2500);
      return;
    }
    setBattleState(nextState);
    setSelectedCardId(null);
  };

  const handleEndTurn = () => {
    if (!isPlayerTurn) return;
    const nextState = endPlayerTurn(battleState);
    setBattleState(nextState);
  };

  const handleNextStage = () => {
    const nextStage = battleState.stage + 1;
    // Reward player with a new funny meme element
    const rewards = [
      { name: 'PPT大赋能', emoji: '📊' },
      { name: '终极深渊显卡', emoji: '🎮' },
      { name: '赛博大还丹', emoji: '💊' },
    ];
    const reward = rewards[battleState.stage % rewards.length];
    onUnlockIngredient(reward.name, reward.emoji);

    const nextBattle = initBattle(deck, nextStage, Math.min(battleState.playerMaxHp, battleState.playerHp + 25));
    setBattleState(nextBattle);
  };

  const handleRestartBattle = () => {
    const restart = initBattle(deck, battleState.stage, 80);
    setBattleState(restart);
  };

  return (
    <div className="battle-arena-container">
      {/* 顶部状态与关卡进度 */}
      <div className="battle-topbar">
        <div className="battle-stage-info">
          <span className="stage-pill">第 {battleState.stage + 1} / {BOSS_STAGES.length} 关</span>
          <h3>{boss.title}</h3>
        </div>
        <div className="battle-top-actions">
          <button className="forge-back-btn" onClick={onGoToForge}>
            <Sparkles size={14} /> 回熔炉锻造
          </button>
        </div>
      </div>

      {/* 战场中央：Boss 区 */}
      <div className="boss-battle-zone">
        <div className="boss-intent-bubble">
          <span className="intent-icon">{boss.intent.emoji}</span>
          <span className="intent-desc">{boss.intent.description}</span>
        </div>

        <div className="boss-avatar-wrapper">
          <span className="boss-emoji-large">{boss.emoji}</span>
        </div>

        <div className="boss-nameplate">
          <h4>{boss.name}</h4>
          <div className="hp-track-wrapper">
            <div
              className="hp-fill boss-hp"
              style={{ width: `${Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100))}%` }}
            />
            <span className="hp-text">{boss.hp} / {boss.maxHp} HP</span>
          </div>

          {/* 状态 Buff / 护盾栏 */}
          <div className="status-badge-row">
            {boss.shield > 0 && (
              <span className="status-badge shield">
                <Shield size={12} /> 护盾 {boss.shield}
              </span>
            )}
            {boss.burnStacks > 0 && (
              <span className="status-badge burn">
                🔥 灼烧 {boss.burnStacks}
              </span>
            )}
            {boss.poisonStacks > 0 && (
              <span className="status-badge poison">
                🍄 剧毒 {boss.poisonStacks}
              </span>
            )}
            {boss.vulnerableTurns > 0 && (
              <span className="status-badge vulnerable">
                ⚠️ 易伤 {boss.vulnerableTurns}回
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 玩家状态与能量面板 */}
      <div className="player-stats-bar">
        <div className="player-vital-box">
          <div className="vital-item hp">
            <Heart size={16} />
            <span>{battleState.playerHp} / {battleState.playerMaxHp}</span>
            <div className="vital-bar">
              <div
                className="vital-bar-fill"
                style={{ width: `${(battleState.playerHp / battleState.playerMaxHp) * 100}%` }}
              />
            </div>
          </div>

          {battleState.playerShield > 0 && (
            <div className="vital-item shield">
              <Shield size={16} />
              <span>{battleState.playerShield} 护盾</span>
            </div>
          )}

          <div className="vital-item energy">
            <Zap size={18} />
            <span className="energy-digits">{battleState.energy} / {battleState.maxEnergy}</span>
          </div>
        </div>

        <div className="deck-counters">
          <span>🎴 抽牌堆: {battleState.drawPile.length}</span>
          <span>🗑️ 弃牌堆: {battleState.discardPile.length}</span>
          <button
            className="end-turn-button"
            disabled={!isPlayerTurn}
            onClick={handleEndTurn}
          >
            结束回合 <ArrowRight size={16} />
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="battle-error-toast">{errorMessage}</div>
      )}

      {/* 底部玩家手牌区 */}
      <div className="hand-cards-container">
        {battleState.hand.length === 0 ? (
          <div className="empty-hand-tip">
            手牌已打光，点击右侧「结束回合」进入下一轮！
          </div>
        ) : (
          battleState.hand.map(card => {
            const canAfford = isPlayerTurn && battleState.energy >= card.cost;
            return (
              <div
                key={card.id}
                className={`battle-card ${canAfford ? 'playable' : 'unplayable'} ${selectedCardId === card.id ? 'card-selected' : ''}`}
                onClick={() => handlePlayCard(card.id)}
              >
                <div className="battle-card-top">
                  <span className="card-cost-gem">⚡{card.cost}</span>
                  <span className="card-name-text">{card.name}</span>
                </div>

                <div className="battle-card-art">
                  <span className="card-art-emoji">{card.emoji}</span>
                </div>

                <div className="battle-card-stats">
                  {card.damage !== undefined && <span className="stat-d">⚔️{card.damage}</span>}
                  {card.shield !== undefined && <span className="stat-s">🛡️{card.shield}</span>}
                  {card.heal !== undefined && <span className="stat-h">💖{card.heal}</span>}
                </div>

                <p className="battle-card-desc">{card.flavorText}</p>
              </div>
            );
          })
        )}
      </div>

      {/* 战况日志抽屉 */}
      <div className="combat-log-stream">
        <div className="combat-log-title">⚔️ 战斗动态</div>
        <div className="combat-log-items">
          {battleState.combatLog.slice(-5).map((log, idx) => (
            <div key={idx} className="log-line">{log}</div>
          ))}
        </div>
      </div>

      {/* 胜利弹窗 */}
      {battleState.status === 'victory' && (
        <div className="battle-modal-backdrop">
          <div className="battle-modal victory-modal">
            <span className="modal-icon">🏆</span>
            <h3>关卡大捷！突破了【{boss.name}】！</h3>
            <p>
              你的自创神卡组合经受住了残酷的实战检验！
              击败 Boss 掉落了全新奇葩词条奖励，已加入你的熔炉材料库！
            </p>
            <div className="victory-actions">
              {battleState.stage < BOSS_STAGES.length - 1 ? (
                <button className="primary-btn" onClick={handleNextStage}>
                  挑战下一层 Boss <ArrowRight size={16} />
                </button>
              ) : (
                <div className="champion-badge">
                  🌟 全通通关！你就是真正的万物卡牌锻造神话！
                </div>
              )}
              <button className="secondary-btn" onClick={onGoToForge}>
                回到熔炉继续炼制 <Sparkles size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 失败弹窗 */}
      {battleState.status === 'defeat' && (
        <div className="battle-modal-backdrop">
          <div className="battle-modal defeat-modal">
            <span className="modal-icon">💀</span>
            <h3>血条清空…你倒在了【{boss.name}】面前</h3>
            <p>
              不要灰心！回工坊把两张卡牌融合成更变态的数值神卡，再来一决高下！
            </p>
            <div className="defeat-actions">
              <button className="primary-btn" onClick={handleRestartBattle}>
                <RotateCcw size={16} /> 满血再战本关
              </button>
              <button className="secondary-btn" onClick={onGoToForge}>
                <Sparkles size={16} /> 回熔炉锻造强化卡组
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
