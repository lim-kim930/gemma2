import { useState } from 'react';
import { Flame, Swords, BookOpen, RotateCcw, Plus, Trash2 } from 'lucide-react';
import type { CraftCard, Ingredient, BattleState } from './types';
import { INITIAL_INGREDIENTS, STARTER_DECK } from './recipes';
import { initBattle } from './engine';
import { Synthesizer } from './Synthesizer';
import { BattleView } from './BattleView';
import './craft-spire.css';

export function CraftSpireGame() {
  const [activeTab, setActiveTab] = useState<'forge' | 'battle' | 'deck'>('forge');
  const [ingredients, setIngredients] = useState<Ingredient[]>(INITIAL_INGREDIENTS);
  const [deck, setDeck] = useState<CraftCard[]>(STARTER_DECK);
  const [battleState, setBattleState] = useState<BattleState>(() => initBattle(STARTER_DECK, 0, 80));

  const handleAddCardToDeck = (card: CraftCard) => {
    setDeck(prev => [...prev, card]);
    // Also refresh the current battle draw pile if battle is in progress
    setBattleState(prev => ({
      ...prev,
      drawPile: [...prev.drawPile, card],
      combatLog: [...prev.combatLog, `✨ 新自创神卡【${card.name}】已实时同步进卡组！`],
    }));
  };

  const handleAddIngredient = (newIng: Ingredient) => {
    setIngredients(prev => [...prev, newIng]);
  };

  const handleUnlockIngredient = (name: string, emoji: string) => {
    const exists = ingredients.some(i => i.name === name);
    if (!exists) {
      setIngredients(prev => [
        ...prev,
        {
          id: `unlocked_${Date.now()}`,
          name,
          emoji,
          category: 'meme',
          description: '击败关卡首领斩获的稀有奖励词条',
        },
      ]);
    }
  };

  const handleRemoveCard = (cardId: string) => {
    if (deck.length <= 3) {
      alert('卡组至少保留 3 张卡牌以维持战斗循环！');
      return;
    }
    setDeck(prev => prev.filter(c => c.id !== cardId));
  };

  const handleResetDeck = () => {
    setDeck(STARTER_DECK);
    setBattleState(initBattle(STARTER_DECK, battleState.stage, 80));
  };

  return (
    <div className="craft-spire-shell">
      {/* 顶部二级导航 */}
      <div className="craft-game-nav">
        <button
          className={activeTab === 'forge' ? 'active' : ''}
          onClick={() => setActiveTab('forge')}
        >
          <Flame size={15} /> 锻造工坊 (Crafting)
        </button>
        <button
          className={activeTab === 'battle' ? 'active' : ''}
          onClick={() => setActiveTab('battle')}
        >
          <Swords size={15} /> 尖塔对战 (Spire Battle)
          {battleState.status === 'player_turn' && <span className="tiny-dot" />}
        </button>
        <button
          className={activeTab === 'deck' ? 'active' : ''}
          onClick={() => setActiveTab('deck')}
        >
          <BookOpen size={15} /> 卡组管理 ({deck.length})
        </button>
      </div>

      {/* 视图切换 */}
      {activeTab === 'forge' && (
        <Synthesizer
          deck={deck}
          onAddCardToDeck={handleAddCardToDeck}
          onGoToBattle={() => setActiveTab('battle')}
          discoveredIngredients={ingredients}
          onAddIngredient={handleAddIngredient}
        />
      )}

      {activeTab === 'battle' && (
        <BattleView
          deck={deck}
          battleState={battleState}
          setBattleState={setBattleState}
          onGoToForge={() => setActiveTab('forge')}
          onUnlockIngredient={handleUnlockIngredient}
        />
      )}

      {activeTab === 'deck' && (
        <div className="deck-management-view">
          <div className="forge-header">
            <div>
              <h2>卡组管理与图鉴</h2>
              <p>查看并管理你当前出战的所有卡牌，可删除不需要的基础卡，精简牌库。</p>
            </div>
            <button className="battle-jump-btn" onClick={handleResetDeck}>
              <RotateCcw size={14} /> 恢复初始卡组
            </button>
          </div>

          <div className="deck-overview-grid">
            {deck.map((card, idx) => (
              <div key={`${card.id}_${idx}`} className="deck-item-card">
                <div className="card-badge-row">
                  <span className={`rarity-tag rarity-${card.rarity}`}>
                    {card.rarity.toUpperCase()}
                  </span>
                  <span className="cost-tag">⚡ 耗费 {card.cost}</span>
                </div>
                <h5>{card.emoji} {card.name}</h5>
                <div className="card-stats-row">
                  {card.damage !== undefined && <span className="stat-pill dmg">⚔️ {card.damage}</span>}
                  {card.shield !== undefined && <span className="stat-pill shd">🛡️ {card.shield}</span>}
                  {card.heal !== undefined && <span className="stat-pill heal">💖 {card.heal}</span>}
                </div>
                <p>{card.flavorText}</p>
                <button
                  className="clear-slots-btn"
                  onClick={() => handleRemoveCard(card.id)}
                  title="从卡组移除此卡"
                >
                  <Trash2 size={13} /> 移出牌组
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
