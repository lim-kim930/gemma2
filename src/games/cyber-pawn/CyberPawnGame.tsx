import { useState, useRef, useEffect } from 'react';
import { Search, DollarSign, Award, Package, ArrowRight, MessageSquare, AlertTriangle, CheckCircle, RotateCcw } from 'lucide-react';
import type { PawnShopState, CustomerEmotion } from './types';
import { initPawnShop, submitOffer, confrontWithFlaw, questionCustomerOffline, nextCustomer } from './engine';
import { useSharedGemma } from '../../core/llm/modelBridge';
import './cyber-pawn.css';

export function CyberPawnGame() {
  const [shopState, setShopState] = useState<PawnShopState>(initPawnShop);
  const [offerPrice, setOfferPrice] = useState<number>(() => shopState.currentCustomer?.initialAskPrice || 5000);
  const [playerQuestion, setPlayerQuestion] = useState('');
  const [activeFlawId, setActiveFlawId] = useState<string | null>(null);
  const [isAiThinking, setIsAiThinking] = useState(false);

  const dialogueEndRef = useRef<HTMLDivElement>(null);
  const { loaded, chat } = useSharedGemma();

  const customer = shopState.currentCustomer;

  useEffect(() => {
    if (customer) {
      setOfferPrice(Math.floor(customer.currentAskPrice * 0.5));
    }
  }, [customer?.id]);

  useEffect(() => {
    dialogueEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [shopState.dialogueHistory.length]);

  const handleMakeOffer = () => {
    const result = submitOffer(shopState, offerPrice);
    setShopState(result.nextState);
  };

  const handleConfrontFlaw = (flawId: string) => {
    const nextState = confrontWithFlaw(shopState, flawId);
    setShopState(nextState);
  };

  const handleAskQuestion = async () => {
    const q = playerQuestion.trim();
    if (!q || !customer) return;
    setPlayerQuestion('');

    if (loaded) {
      setIsAiThinking(true);
      try {
        const systemPrompt = `你现在扮演赛博当铺里的顾客【${customer.name}】（身份：${customer.title}，性格：${customer.personality}）。
你正带着一件物品【${customer.item.name}】向当铺掌柜出售。
物品真实情况：${customer.item.realStory}（是否为假冒伪劣骗局：${customer.item.isScam ? '是' : '否'}）。
你目前的心虚程度：${customer.guilt}%，耐心值：${customer.patience}，当前叫价：${customer.currentAskPrice}元。

【核心规则】：
1. 利用你的 Thinking 思维链，推导玩家的问题是否戳中了你物品的缺陷或痛点。
2. 格式要求：先输出 <thought> 你的内心慌乱或得意独白，更新底价推导 </thought>，然后说出你对外对当铺掌柜说的话。
3. 如果玩家的问题戳中了痛点（如指出了材质、现代充电口、塑料、老八酱油、麦丽素等），在内心独白中惊慌，在外表上结巴擦汗，并愿意大降价；如果玩家只是随口提问，保持自信忽悠！`;

        const res = await chat({
          systemPrompt,
          prompt: `当铺掌柜问你：“${q}”`,
          maxTokens: 512,
          enableThinking: true,
          message: `NPC【${customer.name}】正在心里盘算…`,
        });

        // Parse thought and spoken line
        let thinking = '';
        let speech = res.output;
        const match = res.output.match(/<thought>([\s\S]*?)<\/thought>/i);
        if (match) {
          thinking = match[1].trim();
          speech = res.output.replace(/<thought>[\s\S]*?<\/thought>/gi, '').trim();
        }

        const lowerQ = q.toLowerCase();
        const isHit = ['充电', 'usb', 'type-c', '义乌', '老八', '酱油', '麦丽素', '假', '塑料'].some(k => lowerQ.includes(k));
        const updatedEmotion: CustomerEmotion = isHit && customer.item.isScam ? 'nervous' : 'confident';

        setShopState(prev => {
          if (!prev.currentCustomer) return prev;
          const updatedCust = { ...prev.currentCustomer, emotion: updatedEmotion };
          if (isHit && customer.item.isScam) {
            updatedCust.guilt = 90;
            updatedCust.secretBottomLine = Math.max(50, Math.floor(updatedCust.initialAskPrice * 0.1));
            updatedCust.currentAskPrice = Math.floor(updatedCust.initialAskPrice * 0.25);
          }
          return {
            ...prev,
            currentCustomer: updatedCust,
            dialogueHistory: [
              ...prev.dialogueHistory,
              { id: `msg_p_${Date.now()}`, sender: 'player', text: q, timestamp: Date.now() },
              {
                id: `msg_ai_${Date.now()}`,
                sender: 'customer',
                text: speech,
                thinking,
                emotion: updatedEmotion,
                timestamp: Date.now(),
              },
            ],
          };
        });
      } catch (e) {
        console.warn('AI question failed, using rule fallback:', e);
        setShopState(prev => questionCustomerOffline(prev, q));
      } finally {
        setIsAiThinking(false);
      }
    } else {
      // Offline fallback rule
      setShopState(prev => questionCustomerOffline(prev, q));
    }
  };

  const handleNextCustomer = () => {
    setShopState(prev => nextCustomer(prev));
  };

  const handleResetGame = () => {
    setShopState(initPawnShop());
  };

  const emotionLabels: Record<CustomerEmotion, string> = {
    confident: '自信满满 😼',
    nervous: '冷汗直流 😰',
    angry: '恼羞成怒 😡',
    delighted: '喜笑颜开 🤑',
    leaving: '摔门走人 🚪',
  };

  return (
    <div className="pawn-shell">
      {/* 顶部财务与声誉栏 */}
      <div className="pawn-topbar">
        <div className="pawn-title-group">
          <h2>赛博当铺 · 极限砍价模拟器</h2>
          <p>
            识破市侩顾客的传家宝谎言，利用放大镜查看瑕疵铁证，Gemma 心理博弈极限压价！
          </p>
        </div>

        <div className="pawn-finance-group">
          <span className="finance-pill cash">
            <DollarSign size={15} /> 资金: ¥{shopState.cash.toLocaleString()}
          </span>
          <span className="finance-pill">
            <Award size={15} /> 当铺声誉: {shopState.reputation}%
          </span>
          <span className="finance-pill">
            <Package size={15} /> 仓库库存: {shopState.inventory.length} 件
          </span>
        </div>
      </div>

      {/* 2D 柜台主舞台 */}
      <div className="pawn-counter-stage">
        {/* 左侧：顾客立绘与心理仪表 */}
        <div className="customer-zone">
          {customer ? (
            <>
              <div className="customer-avatar-box">
                <span className="avatar-emoji-large">{customer.avatarEmoji}</span>
                <span className={`emotion-indicator-badge emotion-${customer.emotion}`}>
                  {emotionLabels[customer.emotion]}
                </span>
              </div>

              <div className="customer-bio">
                <h4>{customer.name}</h4>
                <small>{customer.title}</small>
                <div className="personality-tag">“{customer.personality}”</div>
              </div>

              <div className="psychology-meters">
                <div className="meter-row">
                  <div className="meter-label">
                    <span>❤️ 耐心值</span>
                    <b>{customer.patience} / 100</b>
                  </div>
                  <div className="meter-track">
                    <div
                      className="meter-fill patience"
                      style={{ width: `${customer.patience}%` }}
                    />
                  </div>
                </div>

                <div className="meter-row">
                  <div className="meter-label">
                    <span>💧 心虚/慌乱度</span>
                    <b>{customer.guilt}%</b>
                  </div>
                  <div className="meter-track">
                    <div
                      className="meter-fill guilt"
                      style={{ width: `${customer.guilt}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="ask-price-card">
                <small>顾客当前报价</small>
                <b>¥{customer.currentAskPrice.toLocaleString()}</b>
              </div>
            </>
          ) : (
            <div>今日顾客已全部接待完毕！</div>
          )}
        </div>

        {/* 中间：物品展示柜与放大镜检视 */}
        <div className="item-counter-zone">
          {customer && (
            <>
              <div className="item-showcase-box">
                <span className="item-emoji-display">{customer.item.emoji}</span>

                {/* 3个交互式放大镜检查热点 */}
                {customer.item.flaws.map(flaw => (
                  <button
                    key={flaw.id}
                    className={`flaw-hotspot ${flaw.discovered ? 'discovered' : ''}`}
                    style={{ left: `${flaw.xPercent}%`, top: `${flaw.yPercent}%` }}
                    onClick={() => setActiveFlawId(flaw.id)}
                    title={`点击用放大镜检视：${flaw.label}`}
                  >
                    <Search size={14} />
                  </button>
                ))}
              </div>

              <div className="item-info-meta">
                <h3>{customer.item.name}</h3>
                <div className="claimed-history-box">
                  “{customer.item.claimedHistory}”
                </div>
              </div>

              {/* 放大镜检视线索区域 */}
              <div className="magnifier-hints">
                <div className="hint-title">
                  <Search size={14} /> 放大镜检视线索 (点击上方圆点对焦):
                </div>

                <div className="flaws-accordion">
                  {customer.item.flaws.map(flaw => {
                    const isActive = activeFlawId === flaw.id || flaw.discovered;
                    return (
                      <div key={flaw.id} className="flaw-item-row">
                        <div className="flaw-item-header">
                          <span>🔍 部位：{flaw.label}</span>
                          {!flaw.discovered && (
                            <button
                              className="cut-btn"
                              onClick={() => setActiveFlawId(flaw.id)}
                            >
                              细看
                            </button>
                          )}
                        </div>

                        {isActive && (
                          <>
                            <p className="flaw-clue-text">
                              {flaw.clue}
                            </p>
                            {!flaw.discovered && (
                              <button
                                className="confront-btn"
                                onClick={() => handleConfrontFlaw(flaw.id)}
                              >
                                🚨 当面质问此破绽！
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* 右侧：对话历史与 Gemma Thinking */}
        <div className="dialogue-zone">
          <div className="dialogue-history">
            {shopState.dialogueHistory.map(msg => (
              <div key={msg.id} className={`bubble-wrap ${msg.sender}`}>
                <div className="chat-bubble">
                  {msg.text}
                </div>
                {msg.thinking && (
                  <details className="thinking-disclosure" open>
                    <summary>🧠 Gemma 心理博弈推导</summary>
                    <pre>{msg.thinking}</pre>
                  </details>
                )}
              </div>
            ))}
            <div ref={dialogueEndRef} />
          </div>

          {shopState.status === 'negotiating' && (
            <div className="dialogue-input-bar">
              <input
                type="text"
                placeholder="自由打字盘问顾客 (如：你这底部怎么有USB口？)…"
                value={playerQuestion}
                onChange={e => setPlayerQuestion(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAskQuestion()}
                disabled={isAiThinking}
              />
              <button onClick={handleAskQuestion} disabled={isAiThinking || !playerQuestion.trim()}>
                {isAiThinking ? 'NPC思考中…' : '盘问'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 底部砍价与报价操作栏 */}
      {customer && (
        <div className="bargain-strip">
          {shopState.status === 'negotiating' ? (
            <>
              <div className="bargain-slider-row">
                <span>你的出价收购金额:</span>
                <input
                  type="range"
                  min={10}
                  max={customer.initialAskPrice}
                  step={10}
                  value={offerPrice}
                  onChange={e => setOfferPrice(Number(e.target.value))}
                />
                <span className="offer-display-tag">¥{offerPrice.toLocaleString()}</span>
              </div>

              <div className="quick-cut-row">
                <span>快捷大刀砍价:</span>
                <button
                  className="cut-btn"
                  onClick={() => setOfferPrice(Math.max(50, Math.floor(customer.initialAskPrice * 0.1)))}
                >
                  🔪 1 折 (心虚极限压价)
                </button>
                <button
                  className="cut-btn"
                  onClick={() => setOfferPrice(Math.floor(customer.initialAskPrice * 0.3))}
                >
                  3 折
                </button>
                <button
                  className="cut-btn"
                  onClick={() => setOfferPrice(Math.floor(customer.initialAskPrice * 0.5))}
                >
                  5 折 (对半砍)
                </button>
                <button
                  className="cut-btn"
                  onClick={() => setOfferPrice(Math.floor(customer.initialAskPrice * 0.8))}
                >
                  8 折
                </button>
                <button
                  className="cut-btn"
                  onClick={() => setOfferPrice(customer.currentAskPrice)}
                >
                  按顾客要价收
                </button>

                <button
                  className="submit-offer-btn"
                  onClick={handleMakeOffer}
                >
                  🤝 正式提交报价
                </button>
              </div>
            </>
          ) : (
            <div className="after-deal-bar">
              {shopState.status === 'deal_done' && (
                <span className="deal-status-pill success">
                  <CheckCircle size={16} /> 交易已达成！物品已收入当铺仓库。
                </span>
              )}
              {shopState.status === 'customer_left' && (
                <span className="deal-status-pill failed">
                  <AlertTriangle size={16} /> 顾客摔门走人了！
                </span>
              )}
              <button
                className="next-customer-btn"
                onClick={handleNextCustomer}
              >
                接待下一位顾客 <ArrowRight size={15} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* 营业总结结算 */}
      {shopState.status === 'day_ended' && (
        <div className="battle-modal-backdrop">
          <div className="battle-modal">
            <span className="modal-icon">🏪</span>
            <h3>今日营业已打烊！</h3>
            <p>
              今日累计利润估算：{shopState.todayProfit >= 0 ? `+¥${shopState.todayProfit}` : `-¥${Math.abs(shopState.todayProfit)}`} 元！
              当前当铺总资金：¥{shopState.cash} 元。声誉：{shopState.reputation}%。
            </p>
            <button className="primary-btn" onClick={handleResetGame}>
              <RotateCcw size={16} /> 开启新一轮营业周
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
