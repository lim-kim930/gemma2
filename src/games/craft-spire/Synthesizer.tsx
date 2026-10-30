import { useState, useCallback } from 'react';
import { Sparkles, Plus, Flame, ArrowRight, BookOpen, Trash2, Check, RefreshCw } from 'lucide-react';
import type { CraftCard, Ingredient } from './types';
import { INITIAL_INGREDIENTS, makeCraftPrompt, offlineSynthesizeCard, parseCraftOutput } from './recipes';
import { useSharedGemma } from '../../core/llm/modelBridge';

interface SynthesizerProps {
  deck: CraftCard[];
  onAddCardToDeck: (card: CraftCard) => void;
  onGoToBattle: () => void;
  discoveredIngredients: Ingredient[];
  onAddIngredient: (ing: Ingredient) => void;
}

export function Synthesizer({
  deck,
  onAddCardToDeck,
  onGoToBattle,
  discoveredIngredients,
  onAddIngredient,
}: SynthesizerProps) {
  const [slotA, setSlotA] = useState<string | null>(null);
  const [slotB, setSlotB] = useState<string | null>(null);
  const [customWord, setCustomWord] = useState('');
  const [isForging, setIsForging] = useState(false);
  const [lastForgedCard, setLastForgedCard] = useState<CraftCard | null>(null);
  const [forgeMethod, setForgeMethod] = useState<'ai' | 'rule'>('ai');
  const [forgeLog, setForgeLog] = useState<string>('');

  const { loaded, chat } = useSharedGemma();

  const handleSelectElement = (name: string) => {
    if (!slotA) setSlotA(name);
    else if (!slotB) setSlotB(name);
    else setSlotB(name);
  };

  const handleAddCustomWord = () => {
    const trimmed = customWord.trim();
    if (!trimmed) return;
    const exists = discoveredIngredients.some(i => i.name === trimmed);
    if (!exists) {
      const newIng: Ingredient = {
        id: `custom_${Date.now()}`,
        name: trimmed,
        emoji: '💡',
        category: 'concept',
        description: '玩家自创灵感词条',
      };
      onAddIngredient(newIng);
    }
    handleSelectElement(trimmed);
    setCustomWord('');
  };

  const handleForge = useCallback(async () => {
    if (!slotA || !slotB) return;
    setIsForging(true);
    setForgeLog('熔炉烈焰升腾中…');

    try {
      if (loaded) {
        setForgeLog('Gemma 正在理解两张词条的意象碰撞…');
        const { systemPrompt, prompt } = makeCraftPrompt(slotA, slotB);
        const res = await chat({
          systemPrompt,
          prompt,
          maxTokens: 512,
          enableThinking: false,
          message: `Gemma 锻造中：${slotA} + ${slotB}`,
          onToken: (text) => setForgeLog(text),
        });
        const card = parseCraftOutput(res.output, slotA, slotB);
        setLastForgedCard(card);
        setForgeMethod('ai');
        setForgeLog(`✨ 锻造完成！耗时 ${res.seconds.toFixed(1)} 秒`);
      } else {
        // High quality offline fallback
        setForgeLog('离线智慧熔炉正在计算语义融合…');
        await new Promise(r => setTimeout(r, 400));
        const card = offlineSynthesizeCard(slotA, slotB);
        setLastForgedCard(card);
        setForgeMethod('rule');
        setForgeLog('✨ 离线极速锻造完成！');
      }
    } catch (err) {
      console.warn('AI Forge failed, falling back to rule synthesis:', err);
      const card = offlineSynthesizeCard(slotA, slotB);
      setLastForgedCard(card);
      setForgeMethod('rule');
      setForgeLog('模型超时或出错，已通过离线规则成功合成了神卡！');
    } finally {
      setIsForging(false);
    }
  }, [slotA, slotB, loaded, chat]);

  const handleAddCurrentCard = () => {
    if (lastForgedCard) {
      onAddCardToDeck(lastForgedCard);
    }
  };

  return (
    <div className="forge-container">
      {/* 顶部标题与说明 */}
      <div className="forge-header">
        <div>
          <h2>万物锻造熔炉 · 极简合成工坊</h2>
          <p>
            将两张卡牌或词条拖入锻造台，Gemma 当“锻造之神”现场生成拥有奇葩特性的战斗神卡！
          </p>
        </div>
        <div className="forge-quick-actions">
          <span className="deck-badge">
            <BookOpen size={14} /> 当前卡组: {deck.length} 张
          </span>
          <button className="battle-jump-btn" onClick={onGoToBattle}>
            前往尖塔对战 <ArrowRight size={15} />
          </button>
        </div>
      </div>

      <div className="forge-workspace">
        {/* 左侧：材料库与自定义输入 */}
        <div className="ingredient-shelf">
          <div className="shelf-title">
            <span>✨ 元素与词条库 (点击或放入熔炉)</span>
            <small>{discoveredIngredients.length} 种可用</small>
          </div>

          <div className="custom-input-bar">
            <input
              type="text"
              placeholder="输入任意脑洞词条 (如: 疯狂老八、量子力学)…"
              value={customWord}
              onChange={e => setCustomWord(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAddCustomWord()}
            />
            <button onClick={handleAddCustomWord} disabled={!customWord.trim()}>
              <Plus size={14} /> 添加
            </button>
          </div>

          <div className="ingredient-grid">
            {discoveredIngredients.map(ing => (
              <button
                key={ing.id}
                className={`ing-chip ${slotA === ing.name || slotB === ing.name ? 'selected' : ''}`}
                onClick={() => handleSelectElement(ing.name)}
                title={ing.description || ing.name}
              >
                <span className="ing-emoji">{ing.emoji}</span>
                <span className="ing-name">{ing.name}</span>
              </button>
            ))}
          </div>

          <div className="quick-combos">
            <span>💡 推荐融合配方:</span>
            <button onClick={() => { setSlotA('生锈的铁剑'); setSlotB('老板画的饼'); }}>
              铁剑 + 画的饼
            </button>
            <button onClick={() => { setSlotA('火球术'); setSlotB('拼多多砍一刀'); }}>
              火球 + 砍一刀
            </button>
            <button onClick={() => { setSlotA('摸鱼神功'); setSlotB('赛博木鱼'); }}>
              摸鱼 + 木鱼
            </button>
          </div>
        </div>

        {/* 中间：锻造台 */}
        <div className="crucible-arena">
          <div className="crucible-slots">
            <div
              className={`crucible-slot ${slotA ? 'filled' : 'empty'}`}
              onClick={() => setSlotA(null)}
              title={slotA ? '点击移除' : '选择左侧词条放入'}
            >
              {slotA ? (
                <div className="slot-item">
                  <span>{slotA}</span>
                  <small className="slot-remove">点击卸下</small>
                </div>
              ) : (
                <div className="slot-placeholder">
                  <Plus size={20} />
                  <span>第一原料</span>
                </div>
              )}
            </div>

            <div className="fusion-symbol">
              <Flame size={24} className={isForging ? 'pulse-flame' : ''} />
            </div>

            <div
              className={`crucible-slot ${slotB ? 'filled' : 'empty'}`}
              onClick={() => setSlotB(null)}
              title={slotB ? '点击移除' : '选择左侧词条放入'}
            >
              {slotB ? (
                <div className="slot-item">
                  <span>{slotB}</span>
                  <small className="slot-remove">点击卸下</small>
                </div>
              ) : (
                <div className="slot-placeholder">
                  <Plus size={20} />
                  <span>第二原料</span>
                </div>
              )}
            </div>
          </div>

          <div className="forge-actions">
            <button
              className="forge-button"
              disabled={!slotA || !slotB || isForging}
              onClick={handleForge}
            >
              <Sparkles size={18} />
              {isForging ? '神力构筑中…' : loaded ? 'Gemma 现场锻造神卡' : '离线智能炼成神卡'}
            </button>
            {(slotA || slotB) && (
              <button
                className="clear-slots-btn"
                onClick={() => { setSlotA(null); setSlotB(null); }}
              >
                <Trash2 size={14} /> 清空炉台
              </button>
            )}
          </div>

          {forgeLog && (
            <div className="forge-status-log">
              <span className="log-badge">{forgeMethod === 'ai' ? '🤖 Gemma 本地模型' : '⚡ 本地规则引擎'}</span>
              <p>{forgeLog}</p>
            </div>
          )}

          {/* 生成的卡牌展示 */}
          {lastForgedCard && (
            <div className="forged-result-card animate-pop">
              <div className="card-badge-row">
                <span className={`rarity-tag rarity-${lastForgedCard.rarity}`}>
                  {lastForgedCard.rarity.toUpperCase()}
                </span>
                <span className="cost-tag">⚡ 耗费 {lastForgedCard.cost}</span>
              </div>

              <div className="card-main-header">
                <span className="card-emoji-hero">{lastForgedCard.emoji}</span>
                <h4>{lastForgedCard.name}</h4>
              </div>

              <div className="card-stats-row">
                {lastForgedCard.damage !== undefined && (
                  <span className="stat-pill dmg">⚔️ 攻击 {lastForgedCard.damage}</span>
                )}
                {lastForgedCard.shield !== undefined && (
                  <span className="stat-pill shd">🛡️ 护盾 {lastForgedCard.shield}</span>
                )}
                {lastForgedCard.heal !== undefined && (
                  <span className="stat-pill heal">💖 恢复 {lastForgedCard.heal}</span>
                )}
              </div>

              <p className="card-flavor-desc">
                {lastForgedCard.flavorText}
              </p>

              <div className="card-source-meta">
                来源: {lastForgedCard.sourceElements?.join(' + ')}
              </div>

              <div className="card-confirm-actions">
                <button className="add-deck-btn" onClick={handleAddCurrentCard}>
                  <Check size={16} /> 收入当前卡组
                </button>
                <button className="forge-again-btn" onClick={handleForge} disabled={isForging}>
                  <RefreshCw size={14} /> 重新融合
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
