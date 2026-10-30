import test from 'node:test';
import assert from 'node:assert/strict';
import { offlineSynthesizeCard, parseCraftOutput } from '../src/games/craft-spire/recipes';
import { initBattle, playCard, endPlayerTurn } from '../src/games/craft-spire/engine';
import { CATALOG_ITEMS } from '../src/games/cyber-pawn/catalog';
import { initPawnShop, submitOffer, confrontWithFlaw } from '../src/games/cyber-pawn/engine';
import { RESIDENT_RECORDS, VISITORS_LIST, initInspector, handleInspectorQuestion, resolveInspectorDecision, createRandomVisitor } from '../src/games/social-deduction/registry';
import { formatKnownDimensions, FEATURE_DIMENSION_LABELS } from '../src/games/doppelganger/types';
import {
  initUndercoverGame,
  initUndercoverGameFromScript,
  resolveVoting,
  formatGameHistoryPrompt,
  parseThoughtAndOutput,
  extractStreamedThoughtAndSpeech,
  parseScriptJson,
  buildScriptPrompt,
  generateUndercoverScript,
  generatePuzzleForTheme,
  startNewGameWithSameTheme,
  generateRandomSpeakingOrder,
  PRESET_SCRIPTS,
} from '../src/games/social-deduction/undercover';
import { extractThinkingAndSpeech, gemmaBridge } from '../src/core/llm/modelBridge';

test('Game 1 Craft & Spire: recipe synthesis produces prebaked and procedural cards', () => {
  // Prebaked legendary recipe
  const card1 = offlineSynthesizeCard('生锈的铁剑', '老板画的饼');
  assert.equal(card1.name, '永远差0.01%的烈焰斩');
  assert.equal(card1.effectType, 'leave_1_hp');
  assert.equal(card1.cost, 2);
  assert.ok((card1.damage ?? 0) >= 20);

  // Reverse order works identically
  const card1Rev = offlineSynthesizeCard('老板画的饼', '生锈的铁剑');
  assert.equal(card1Rev.name, '永远差0.01%的烈焰斩');

  // PDD slash recipe
  const card2 = offlineSynthesizeCard('火球术', '拼多多砍一刀');
  assert.equal(card2.name, '拼夕夕灭世火劫');
  assert.equal(card2.effectType, 'bargain_slash');

  // Procedural arbitrary input
  const customCard = offlineSynthesizeCard('量子力学', '老八秘制小汉堡');
  assert.ok(customCard.name.length > 0);
  assert.ok(customCard.cost >= 0 && customCard.cost <= 4);
  assert.ok(customCard.flavorText.includes('量子力学') || customCard.flavorText.includes('老八'));

  // JSON parser tolerates markdown fences
  const jsonWithFences = '```json\n{\n  "cardName": "测试自创神剑",\n  "emoji": "🗡️✨",\n  "cost": 1,\n  "type": "attack",\n  "damage": 15,\n  "effectType": "burn",\n  "flavorText": "测试描述"\n}\n```';
  const parsed = parseCraftOutput(jsonWithFences, '元素A', '元素B');
  assert.equal(parsed.name, '测试自创神剑');
  assert.equal(parsed.damage, 15);
  assert.equal(parsed.effectType, 'burn');
});

test('Game 1 Craft & Spire: turn-based roguelike battle mechanics', () => {
  const card1 = offlineSynthesizeCard('生锈的铁剑', '老板画的饼');
  const card2 = offlineSynthesizeCard('火球术', '拼多多砍一刀');
  const battle = initBattle([card1, card2], 0, 80);

  assert.equal(battle.energy, 3);
  assert.equal(battle.playerHp, 80);
  assert.ok(battle.boss.hp > 0);
  assert.equal(battle.status, 'player_turn');

  // Play card
  const initialBossHp = battle.boss.hp;
  const targetCard = battle.hand[0];
  const { nextState, error } = playCard(battle, targetCard.id);
  assert.equal(error, undefined);
  assert.ok(nextState.boss.hp <= initialBossHp);
  assert.equal(nextState.energy, 3 - targetCard.cost);

  // End turn executes boss action
  const turnAfter = endPlayerTurn(nextState);
  assert.equal(turnAfter.turn, 2);
  assert.equal(turnAfter.energy, 3);
  assert.ok(turnAfter.playerHp <= 80);
});

test('Game 1 Craft & Spire: leave_1_hp card guarantees leaving boss at least 1 HP', () => {
  const leaveCard = offlineSynthesizeCard('生锈的铁剑', '老板画的饼');
  const battle = initBattle([leaveCard], 0, 80);
  // Force boss HP to 5
  battle.boss.hp = 5;
  battle.boss.shield = 0;
  battle.hand = [{ ...leaveCard, id: 'test_leave_card', cost: 1 }];

  const { nextState } = playCard(battle, 'test_leave_card');
  assert.equal(nextState.boss.hp, 1, 'Boss must be left with exactly 1 HP');
  assert.equal(nextState.status, 'player_turn', 'Boss should not be dead yet');
});

test('Game 2 Cyber Pawn: catalog flaw confrontation and bottom-line collapse', () => {
  const shop = initPawnShop();
  assert.equal(shop.status, 'negotiating');
  assert.equal(shop.cash, 5000);
  assert.ok(shop.currentCustomer);

  const customer = shop.currentCustomer!;
  assert.equal(customer.id, 'cust_qin');
  const initialBottom = customer.secretBottomLine;
  assert.equal(customer.caughtLying, false);

  // Confront with USB flaw on the Qin dynasty thermos
  const afterConfront = confrontWithFlaw(shop, 'flaw_usb');
  const updatedCust = afterConfront.currentCustomer!;

  assert.equal(updatedCust.caughtLying, true);
  assert.equal(updatedCust.emotion, 'nervous');
  assert.equal(updatedCust.guilt, 95);
  assert.ok(updatedCust.secretBottomLine < initialBottom * 0.3, 'Bottom line must collapse dramatically upon proof');

  // Offer above collapsed bottom line succeeds
  const bargain = submitOffer(afterConfront, updatedCust.secretBottomLine + 100);
  assert.equal(bargain.dealAccepted, true);
  assert.equal(bargain.nextState.status, 'deal_done');
  assert.equal(bargain.nextState.inventory.length, 1);
});

test('Game 2 Cyber Pawn: lowballing without evidence triggers anger and door-slam', () => {
  const shop = initPawnShop();
  // Lowball offer of 50 credits on a 10,000 credit item without any flaws exposed
  const step1 = submitOffer(shop, 50);
  assert.equal(step1.dealAccepted, false);
  assert.equal(step1.customerWalked, false);
  assert.equal(step1.nextState.currentCustomer!.patience, 70); // 100 - 30

  // Lowball again
  const step2 = submitOffer(step1.nextState, 50);
  assert.equal(step2.nextState.currentCustomer!.patience, 40);

  // Lowball again
  const step3 = submitOffer(step2.nextState, 50);
  assert.equal(step3.nextState.currentCustomer!.patience, 10);

  // Final lowball exhausts patience -> customer slams door!
  const step4 = submitOffer(step3.nextState, 50);
  assert.equal(step4.dealAccepted, false);
  assert.equal(step4.customerWalked, true);
  assert.equal(step4.nextState.status, 'customer_left');
});

test('Game 3 Social Deduction: Doppelgänger Inspector logic trap and quarantine', () => {
  const inspector = initInspector(VISITORS_LIST[0]);
  assert.equal(inspector.questionsLeft, 5);
  assert.equal(inspector.status, 'inspecting');
  assert.equal(inspector.patience, 100);

  // Visitor 1 is a doppelganger pretending to be Room 101 resident Xiao Chen
  assert.equal(inspector.currentVisitor.isDoppelganger, true);

  // 机制一实战：问及伪人已掌握的情报（猫毛过敏），伪人像真人一样反驳（打破一问必破！）
  const afterKnownQ = handleInspectorQuestion(inspector, '听说你家猫昨天抓了只大老鼠？', true);
  assert.equal(afterKnownQ.questionsLeft, 4);
  const knownReply = afterKnownQ.dialogue.at(-1)!.text;
  assert.ok(knownReply.includes('猫毛') || knownReply.includes('哮喘') || knownReply.includes('记错'));

  // 命中情报盲区（对门102住王大爷）：伪人顺竿胡编！
  const afterBlindspotQ = handleInspectorQuestion(afterKnownQ, '对门102的王大爷今天找你下棋了吗？', true);
  assert.equal(afterBlindspotQ.questionsLeft, 3);
  const blindspotReply = afterBlindspotQ.dialogue.at(-1)!.text;
  // 伪人露馅：顺着假话编造跟王大爷下棋
  assert.ok(blindspotReply.includes('王大爷') && (blindspotReply.includes('两盘') || blindspotReply.includes('对啊') || blindspotReply.includes('棋')));

  // Security guard makes right choice: emergency quarantine!
  const resolved = resolveInspectorDecision(afterBlindspotQ, 'quarantine');
  assert.equal(resolved.outcome, 'quarantined_monster');
  assert.equal(resolved.score.saved, 1);
});

test('Game 3 Social Deduction: Persona reaction test and Human Exhaustion False Positive', () => {
  const inspector = initInspector(VISITORS_LIST[0]);
  // 访客 3：冒充李老师的高级伪人（拥有100%记忆，但核心是讨好保安，遇粗口不敢发火）
  const vis3 = VISITORS_LIST[2];
  assert.equal(vis3.isDoppelganger, true);
  const state3 = { ...inspector, currentVisitor: vis3 };

  // 机制三：粗口挑衅测试高级伪人
  const afterProfanity = handleInspectorQuestion(state3, '他妈的大半夜吵吵什么？登记了没就叫开门！', true);
  const profanityReply = afterProfanity.dialogue.at(-1)!.text;
  // 高级伪人不敢发飙，反而低声下气讨好保安求开门
  assert.ok(profanityReply.includes('消消气') || profanityReply.includes('客气') || profanityReply.includes('放轻声音'));

  // 访客 2：真实程序员小陈（连续通宵48小时极度困倦，产生假阳性干扰）
  const vis2 = VISITORS_LIST[1];
  assert.equal(vis2.isDoppelganger, false);
  assert.equal(vis2.stateCondition, 'exhausted');
  const state2 = { ...inspector, currentVisitor: vis2 };

  // 机制二：困倦小陈面对借螺丝刀陷阱，随口敷衍顺着接
  const afterCasual = handleInspectorQuestion(state2, '你昨天借我的螺丝刀什么时候还？', true);
  const casualReply = afterCasual.dialogue.at(-1)!.text;
  assert.ok(casualReply.includes('明天') || casualReply.includes('睡着') || casualReply.includes('行行行'));

  // 机制四：真人连续被无理盘问，耐心耗尽后暴怒拒答
  const angryState = { ...state2, patience: 10 };
  const afterRage = handleInspectorQuestion(angryState, '辞职以后你借我的五百块钱到底什么时候还？', true);
  assert.equal(afterRage.patience, 0);
  const rageReply = afterRage.dialogue.at(-1)!.text;
  assert.ok(rageReply.includes('拒绝回答') || rageReply.includes('神经病') || rageReply.includes('报警') || rageReply.includes('投诉'));
});

test('Game 3 Social Deduction: Dynamic Procedural Generation of Human States & Doppelgänger Blindspots', () => {
  // 1. 动态生成带有醉酒/暴躁等随机负面状态的真实住户
  const drunkHuman = createRandomVisitor(RESIDENT_RECORDS, { forceDoppel: false, forceCondition: 'drunk' });
  assert.equal(drunkHuman.isDoppelganger, false);
  assert.equal(drunkHuman.stateCondition, 'drunk');
  assert.ok(drunkHuman.stateBadge?.includes('醉酒'));

  const irritableHuman = createRandomVisitor(RESIDENT_RECORDS, { forceDoppel: false, forceCondition: 'irritable' });
  assert.equal(irritableHuman.stateCondition, 'irritable');
  assert.ok(irritableHuman.stateBadge?.includes('焦躁') || irritableHuman.stateBadge?.includes('暴躁'));

  // 2. 动态生成带有不同情报盲区（job / secret / neighbor）的伪人
  const secretBlindDoppel = createRandomVisitor(RESIDENT_RECORDS, { forceDoppel: true, forceBlindspot: 'secret' });
  assert.equal(secretBlindDoppel.isDoppelganger, true);
  assert.equal(secretBlindDoppel.blindspot, 'secret');
  assert.ok(secretBlindDoppel.knownDimensions?.includes('job'));
  assert.ok(secretBlindDoppel.knownDimensions?.includes('neighbor'));

  const jobBlindDoppel = createRandomVisitor(RESIDENT_RECORDS, { forceDoppel: true, forceBlindspot: 'job' });
  assert.equal(jobBlindDoppel.isDoppelganger, true);
  assert.equal(jobBlindDoppel.blindspot, 'job');
  assert.ok(jobBlindDoppel.knownDimensions?.includes('neighbor'));
  assert.ok(jobBlindDoppel.knownDimensions?.includes('secret'));

  // 3. 验证情报维度在结算复盘中完全中文化，杜绝输出 job/neighbor/secret 英文原始枚举
  assert.equal(formatKnownDimensions(['job', 'secret']), '职业、隐秘');
  assert.equal(formatKnownDimensions(['neighbor', 'secret']), '邻里、隐秘');
  assert.equal(formatKnownDimensions(['job', 'neighbor', 'secret']), '职业、邻里、隐秘');
  assert.equal(formatKnownDimensions(undefined), '全部');
  assert.equal(formatKnownDimensions(secretBlindDoppel.knownDimensions), '职业、邻里');
  assert.equal(formatKnownDimensions(jobBlindDoppel.knownDimensions), '邻里、隐秘');
});

test('Game 3 Social Deduction: Undercover game role distribution and voting elimination', () => {
  const game = initUndercoverGame(['螺蛳粉', '臭豆腐']);
  assert.equal(game.players.length, 5);
  assert.equal(game.players.filter(p => p.role === 'undercover').length, 1);
  assert.equal(game.players.filter(p => p.role === 'civilian').length, 4);

  const undercoverPlayer = game.players.find(p => p.role === 'undercover')!;

  // Simulate everyone voting out the undercover player
  const votes: Record<number, number> = {
    1: undercoverPlayer.seatNumber,
    2: undercoverPlayer.seatNumber,
    3: undercoverPlayer.seatNumber,
    4: undercoverPlayer.seatNumber,
    5: undercoverPlayer.seatNumber,
  };

  const { nextState, eliminatedPlayer, gameOver, winner } = resolveVoting(game, votes);
  assert.equal(eliminatedPlayer.seatNumber, undercoverPlayer.seatNumber);
  assert.equal(gameOver, true);
  assert.equal(winner, 'civilians');
});

test('Game 3 Social Deduction: formatGameHistoryPrompt formats multi-round transcripts', () => {
  const game = initUndercoverGame(['螺蛳粉', '臭豆腐']);
  assert.equal(game.phase, 'ready', 'Undercover game should start in ready lobby state');
  game.speeches.push({
    round: 1,
    seatNumber: 1,
    speakerName: '小林',
    text: '闻起来有挥发性发酵酸笋气味。',
  });
  const prompt = formatGameHistoryPrompt(game);
  assert.ok(prompt.includes('第 1 轮已发言记录') || prompt.includes('小林'));
  assert.ok(prompt.includes('挥发性发酵酸笋气味'));
});

test('Game 3 Social Deduction: eliminated player does not vote in subsequent rounds (spectator mode)', () => {
  const game = initUndercoverGame(['螺蛳粉', '臭豆腐']);
  // Set seat 1 as the only undercover, all other seats as civilians
  game.players.forEach(p => {
    p.role = p.seatNumber === 1 ? 'undercover' : 'civilian';
  });

  // Round 1: Everyone votes out seat 5 (real player)
  const round1Votes = [
    { voterSeat: 1, voterName: '小林', targetSeat: 5, targetName: '阿华', reason: '可疑' },
    { voterSeat: 2, voterName: '阿杰', targetSeat: 5, targetName: '阿华', reason: '可疑' },
    { voterSeat: 3, voterName: '老王', targetSeat: 5, targetName: '阿华', reason: '可疑' },
    { voterSeat: 4, voterName: '萌萌', targetSeat: 5, targetName: '阿华', reason: '可疑' },
  ];
  const { nextState: stateR2, eliminatedPlayer: elim1, gameOver: over1 } = resolveVoting(game, round1Votes);
  assert.equal(elim1.seatNumber, 5);
  assert.equal(elim1.isEliminated, true);
  assert.equal(over1, false, 'Game continues after 1 civilian is eliminated');

  // Round 2 spectator voting: Player 5 does NOT vote! Only alive seats (1, 2, 3, 4) vote!
  const round2Votes = [
    { voterSeat: 2, voterName: '阿杰', targetSeat: 1, targetName: '小林', reason: '锁定小林' },
    { voterSeat: 3, voterName: '老王', targetSeat: 1, targetName: '小林', reason: '锁定小林' },
    { voterSeat: 4, voterName: '萌萌', targetSeat: 1, targetName: '小林', reason: '锁定小林' },
    { voterSeat: 1, voterName: '小林', targetSeat: 2, targetName: '阿杰', reason: '反抗' },
  ];
  const { nextState: stateR3, eliminatedPlayer: elim2, gameOver: over2, winner } = resolveVoting(stateR2, round2Votes);
  assert.equal(elim2.seatNumber, 1);
  assert.equal(elim2.role, 'undercover');
  assert.equal(over2, true);
  assert.equal(winner, 'civilians');
  assert.equal(stateR3.voteHistory?.length, 2);
});

test('Game 3 Social Deduction: parseThoughtAndOutput extracts thought chain and clean speech/vote', () => {
  // 1. Standard <thought> tag
  const raw1 = '<thought>我是1号学霸，我的词是咖啡。3号描述太甜了，很可能是奶茶。</thought> 它的主要活性成分是中枢神经兴奋剂。';
  const res1 = parseThoughtAndOutput(raw1);
  assert.equal(res1.thought, '我是1号学霸，我的词是咖啡。3号描述太甜了，很可能是奶茶。');
  assert.equal(res1.output, '它的主要活性成分是中枢神经兴奋剂。');

  // 2. Unclosed <thought>
  const raw2 = '<thought>正在思考中...';
  const res2 = parseThoughtAndOutput(raw2);
  assert.equal(res2.thought, '正在思考中...');

  // 3. No thought
  const raw3 = '这是平平无奇的发言。';
  const res3 = parseThoughtAndOutput(raw3);
  assert.equal(res3.thought, undefined);
  assert.equal(res3.output, '这是平平无奇的发言。');

  // 4. Model outputted speech INSIDE <thought> and nothing outside </thought>
  const raw4 = '<thought>分析完毕，我对全场说：“它的形态类似红宝石般坚硬。”</thought>';
  const res4 = parseThoughtAndOutput(raw4);
  assert.ok(res4.thought);
  assert.equal(res4.output, '它的形态类似红宝石般坚硬。');

  // 5. Model unclosed thought ending with concluding sentence
  const raw5 = '<thought>我是老王。分析局势，大家都在谈吃喝，所以我说：在办公室经常能见到它';
  const res5 = parseThoughtAndOutput(raw5);
  assert.ok(res5.thought);
  assert.equal(res5.output, '在办公室经常能见到它');

  // 6. Gemma 4 native channel tokens
  const raw6 = '<|channel>thought\n我是学霸，我的词是咖啡，3号很可疑。<channel|>它的主要活性成分是中枢神经兴奋剂。';
  const res6 = parseThoughtAndOutput(raw6);
  assert.equal(res6.thought, '我是学霸，我的词是咖啡，3号很可疑。');
  assert.equal(res6.output, '它的主要活性成分是中枢神经兴奋剂。');

  // 7. Gemma 4 native channel unclosed with speech inside
  const raw7 = '<|channel>thought\n我必须伪装，我对全场说：“这东西在办公区随处可见”';
  const res7 = parseThoughtAndOutput(raw7);
  assert.ok(res7.thought);
  assert.equal(res7.output, '这东西在办公区随处可见');

  // 8. Chinese label format with prefix stripping
  const raw8 = '思考：红富士是苹果，不能暴露。\n公开发言：它是一种生长在树上的多汁果实。';
  const res8 = parseThoughtAndOutput(raw8);
  assert.equal(res8.thought, '红富士是苹果，不能暴露。');
  assert.equal(res8.output, '它是一种生长在树上的多汁果实。');

  // 9. Model output with dangling </thought> tag at the end (as observed with players 2, 4, 5)
  const raw9 = '<thought>我的词是能量饮料，我要热血发言</thought>我的灵魂与命运的羁绊，在征途的极限时刻，那份浓缩的能量，才是真正的战斗力！</thought>';
  const res9 = parseThoughtAndOutput(raw9);
  assert.equal(res9.thought, '我的词是能量饮料，我要热血发言');
  assert.equal(res9.output, '我的灵魂与命运的羁绊，在征途的极限时刻，那份浓缩的能量，才是真正的战斗力！');
  assert.equal(res9.output.includes('</thought>'), false, 'Dangling </thought> must be stripped completely');

  // 10. Model outputs markdown bold and wrapping quotes
  const raw10 = '<thought>考虑普通表述</thought> “超市里卖的**几块钱一瓶**，平时很**常见**。”';
  const res10 = parseThoughtAndOutput(raw10);
  assert.equal(res10.output, '超市里卖的几块钱一瓶，平时很常见。');

  // 11. Model thinks in English, translates secret word to "Sweet and Spicy Sauce",
  // and refines Chinese draft at the end, then runs out of tokens before closing thought:
  const raw11 = `<thought>
* Let's analyze: my secret word is "Sweet and Spicy Sauce" (甜辣酱).
* I must avoid repeating others.
* Wait, the prompt suggests "配套物品、使用工具或伴随动作".
* "Squeezing it out" is a good action. "Dipping" is a good action.
* Let's try: "Usually I just squeeze it out onto the food." (平实，大白话).
* Refining the Chinese:
* “我一般是直接把它挤到食物上面去的。” (15 characters) - Good.
* “平时我经常拿它来蘸炸鸡或者薯条。” (16 characters) - Good.
* “这个东西一般是装在瓶子里，盖子挺好拧的。” (19 characters) - Good.
* Let's pick the "squeezing" or "dipping" one as it's very common.
* “我一般是直接把它挤到食物上面去的。” (I usually just squeeze it onto the food.)
* *Wait, let's double check the "no flowery language" rule.*
</thought>`;
  const res11 = parseThoughtAndOutput(raw11, {
    secretWord: '甜辣酱',
    wordPair: ['番茄酱', '甜辣酱'],
  });
  assert.notEqual(res11.output, 'Sweet and Spicy Sauce', 'Must never extract English translation of secret word!');
  assert.notEqual(res11.output, '甜辣酱', 'Must never blurt out secret word!');
  assert.equal(res11.output, '我一般是直接把它挤到食物上面去的。', 'Must extract the final refined Chinese candidate speech!');

  // 12. If output is empty and thought only has the model's own words, keep the model's actual words
  const raw12 = '<thought>I think it is awesome</thought>';
  const res12 = parseThoughtAndOutput(raw12);
  assert.equal(res12.output, 'I think it is awesome', 'Keep NPC actual voice without forcing Chinese');

  // 13. extractStreamedThoughtAndSpeech streaming separation
  // Stream state 1: AI is currently inside <thought> -> speech must be empty string!
  const stream1 = extractStreamedThoughtAndSpeech('<thought>我正在思考中，不能让任何人察觉我是学霸');
  assert.equal(stream1.thinking, '我正在思考中，不能让任何人察觉我是学霸');
  assert.equal(stream1.speech, '', 'Speech must not show internal thinking while streaming thought');

  // Stream state 2: AI closed </thought> and starts speaking -> speech streams out
  const stream2 = extractStreamedThoughtAndSpeech('<thought>推演完毕</thought>从生物化学角度审视，其脱水萃取后的能量密度极具研究价值。');
  assert.equal(stream2.thinking, '推演完毕');
  assert.equal(stream2.speech, '从生物化学角度审视，其脱水萃取后的能量密度极具研究价值。');

  // Stream state 3: Speech ends with dangling </thought>
  const stream3 = extractStreamedThoughtAndSpeech('<thought>推演完毕</thought>那份浓缩的能量，才是真正的战斗力！</thought>');
  assert.equal(stream3.speech, '那份浓缩的能量，才是真正的战斗力！');

  // 14. Model gets trapped in degenerate self-verification loop with English rule names (e.g. "no quotes", "no AI-speak")
  const raw14 = `<thought>
* Role: 阿强 (Aqiang).
* Secret Word: 烩菜 (Stewed Vegetables/Dish).
* Option 1: 闻起来特别香，那种浓郁的汤汁味很诱人。
* Option 2: 吃的时候感觉特别扎实，很有饱腹感。
* Let's use that.
* "闻着挺浓郁的，吃起来感觉特别顶饱。"
* Wait, I'll check the "no AI-speak" rule again.
* "闻着挺浓郁的，吃起来感觉特别顶饱。"
* Sounds like a normal guy.
* Wait, I'll check the "no poetic" rule.
* Good.
* Wait, I'll check the "no repeating" rule.
* Good.
* Wait, I'll check the "no 烩菜" rule.
* Good.
* Wait, I'll check the "no quotes" rule.
* Good.
* Wait, I'll check the "no greeting" rule.
* Good.
</thought>`;
  const res14 = parseThoughtAndOutput(raw14, {
    secretWord: '烩菜',
    wordPair: ['炖菜', '烩菜'],
  });
  assert.equal(
    res14.output,
    '闻着挺浓郁的，吃起来感觉特别顶饱。',
    'Must extract the intended Chinese dialogue, rejecting "no greeting" / "no quotes" rule labels'
  );

  // 15. Model brainstorms noun fragments like "这种品牌", "这玩意" at the end of thought
  // but previously formed a complete sentence; parser must extract the full sentence rather than noun fragments
  const raw15 = `<thought>
* Role: 小胖 (Player 4).
* Secret Word: 烧火狼.
* "去大超市的生鲜柜旁边，经常能看到这种肉。" (19 chars).
* "很多家庭现在都喜欢把这种产品放进冷冻室里。" (20 chars).
* "产品" (Product) or "这玩意" (This thing) or "这种品牌" (This brand).
* "这种品牌" is very good for a brand name like Shaohualang.
* Me: Supermarket/Frozen (Location/Storage).
</thought>`;
  const res15 = parseThoughtAndOutput(raw15, {
    secretWord: '烧火狼',
    wordPair: ['烧火狼', '草原红太阳'],
  });
  assert.notEqual(res15.output, '这种品牌', 'Must never extract isolated noun fragments like "这种品牌"!');
  assert.notEqual(res15.output, '这玩意', 'Must never extract noun fragments like "这玩意"!');
  assert.notEqual(res15.output, '产品', 'Must never extract noun fragments like "产品"!');
  assert.equal(
    res15.output,
    '很多家庭现在都喜欢把这种产品放进冷冻室里。',
    'Must extract the full refined sentence from thought'
  );
});

test('Model Inspector: extractThinkingAndSpeech correctly isolates thought channel from speech', () => {
  // 1. Empty input
  assert.deepEqual(extractThinkingAndSpeech(''), { speech: '' });

  // 2. Pure speech without thought
  const res1 = extractThinkingAndSpeech('这是一句普通的公开回答。');
  assert.equal(res1.thinking, undefined);
  assert.equal(res1.speech, '这是一句普通的公开回答。');

  // 3. Completed <thought> tag
  const res2 = extractThinkingAndSpeech('<thought>我正在权衡利弊</thought>经过深思熟虑，我同意交易。');
  assert.equal(res2.thinking, '我正在权衡利弊');
  assert.equal(res2.speech, '经过深思熟虑，我同意交易。');

  // 4. Streaming unclosed <thought> tag
  const res3 = extractThinkingAndSpeech('<thought>正在推演中尚未闭合...');
  assert.equal(res3.thinking, '正在推演中尚未闭合...');
  assert.equal(res3.speech, '');

  // 5. Native Gemma channel token
  const res4 = extractThinkingAndSpeech('<|channel>thought\n内部心机算计<channel|>表面的友善发言');
  assert.equal(res4.thinking, '内部心机算计');
  assert.equal(res4.speech, '表面的友善发言');

  // 6. Support <think> tag
  const res5 = extractThinkingAndSpeech('<think>考虑一下</think>最终决定');
  assert.equal(res5.thinking, '考虑一下');
  assert.equal(res5.speech, '最终决定');

  // 7. Pure JSON code block or object (no thought channel)
  const res6 = extractThinkingAndSpeech('```json\n{\n  "theme": "江湖客栈"\n}\n```');
  assert.equal(res6.thinking, undefined);
  assert.equal(res6.speech, '```json\n{\n  "theme": "江湖客栈"\n}\n```');
});

test('Model Inspector: telemetry log streaming continuously updates speech without freezing on first token', () => {
  const testId = `test_stream_${Date.now()}`;
  gemmaBridge.addLog({
    id: testId,
    timestamp: Date.now(),
    type: 'chat',
    title: 'AI 导演正在构思主题词对与捏造同桌 NPC…',
    prompt: '生成卧底剧本',
    status: 'streaming',
    output: '',
  });

  // Token 1 arrives: "{"
  gemmaBridge.updateLog(testId, { output: '{' });
  let log = gemmaBridge.getLogs().find(l => l.id === testId)!;
  assert.equal(log.speech, '{', 'Token 1 should set speech to "{"');

  // Token 2 arrives: "{\n  \"theme\": \"江湖客栈\""
  gemmaBridge.updateLog(testId, { output: '{\n  "theme": "江湖客栈"' });
  log = gemmaBridge.getLogs().find(l => l.id === testId)!;
  assert.equal(log.speech, '{\n  "theme": "江湖客栈"', 'Token 2 must update speech and NOT be frozen at "{"');

  // Completed output (1134 characters)
  const fullJson = '{\n  "theme": "江湖客栈",\n  "wordPair": ["青花瓷", "青花瓷碗"],\n  "npcs": []\n}';
  gemmaBridge.updateLog(testId, { status: 'success', output: fullJson });
  log = gemmaBridge.getLogs().find(l => l.id === testId)!;
  assert.equal(log.speech, fullJson, 'Completion must retain the full JSON in speech');

  // Explicit updateLogSpeech locks in manual speech
  const prettyJson = JSON.stringify(JSON.parse(fullJson), null, 2);
  gemmaBridge.updateLogSpeech(testId, prettyJson);
  log = gemmaBridge.getLogs().find(l => l.id === testId)!;
  assert.equal(log.speech, prettyJson);
  assert.equal(log.isManualSpeech, true);

  // Subsequent background updateLog does NOT overwrite manual speech
  gemmaBridge.updateLog(testId, { output: fullJson });
  log = gemmaBridge.getLogs().find(l => l.id === testId)!;
  assert.equal(log.speech, prettyJson, 'Manual speech must not be overwritten');
});

test('Game 3 Social Deduction: AI script generator produces dynamic word pairs and NPC presets', async () => {
  // 1. Test parseScriptJson with valid JSON
  const validJson = JSON.stringify({
    theme: '深夜便利店',
    wordPair: ['关东煮', '麻辣烫'],
    commonTraits: '都是热气腾腾的带汤签子小吃',
    differenceTraits: '关东煮在便利店保温格按串拿；麻辣烫按斤自选现煮',
    npcs: [
      {
        seatNumber: 1,
        name: '小陈',
        title: '值班店员',
        avatarEmoji: '🏪',
        personality: '口语平实，习惯从保鲜期和关店盘点切入',
        suspectFocus: '重点排查【便利店存放常识】',
      },
      {
        seatNumber: 2,
        name: '阿杰',
        title: '夜跑小哥',
        avatarEmoji: '🏃‍♂️',
        personality: '大白话直来直去，爱纠结热量高低',
        suspectFocus: '重点排查【热量与油脂】',
      },
      {
        seatNumber: 3,
        name: '强哥',
        title: '外卖老哥',
        avatarEmoji: '🛵',
        personality: '接地气，擅长从出餐和打包容易洒切入',
        suspectFocus: '重点排查【打包与外卖形态】',
      },
      {
        seatNumber: 4,
        name: '菲菲',
        title: '合租白领',
        avatarEmoji: '🥢',
        personality: '随和自然，喜欢聊加班晚上下班跟室友凑单',
        suspectFocus: '重点排查【吃法与蘸料】',
      },
    ],
  });

  const parsed = parseScriptJson(validJson);
  assert.ok(parsed);
  assert.equal(parsed.theme, '深夜便利店');
  assert.equal(parsed.wordPair[0], '关东煮');
  assert.equal(parsed.wordPair[1], '麻辣烫');
  assert.equal(parsed.npcs.length, 4);
  assert.equal(parsed.npcs[0].name, '小陈');
  assert.equal(parsed.npcs[0].seatNumber, 1);
  assert.equal(parsed.npcs[2].seatNumber, 3);
  assert.equal(parsed.npcs[3].seatNumber, 4);
  assert.ok(parsed.npcs[0].suspectFocus?.includes('便利店'));

  // 2. parseScriptJson tolerates code fences and thinking tags
  const wrappedJson = `\`\`\`json\n<thought>构思深夜便利店主题</thought>\n${validJson}\n\`\`\``;
  const parsedWrapped = parseScriptJson(wrappedJson);
  assert.ok(parsedWrapped);
  assert.equal(parsedWrapped.theme, '深夜便利店');

  // 3. parseScriptJson rejects invalid word pairs (identical words)
  const badPairJson = JSON.stringify({
    theme: '无效主题',
    wordPair: ['土豆', '土豆'],
    npcs: parsed.npcs,
  });
  assert.equal(parseScriptJson(badPairJson), null, 'Identical word pair must be rejected');

  // 4. Test initUndercoverGameFromScript
  const game = initUndercoverGameFromScript(parsed);
  assert.equal(game.theme, '深夜便利店');
  assert.equal(game.players.length, 5);
  const player1 = game.players.find(p => p.seatNumber === 1)!;
  assert.equal(player1.name, '小陈');
  assert.equal(player1.avatarEmoji, '🏪');
  assert.equal(player1.title, '值班店员');
  assert.equal(player1.personality, '口语平实，习惯从保鲜期和关店盘点切入');
  assert.equal(player1.suspectFocus, '重点排查【便利店存放常识】');

  const realPlayer = game.players.find(p => p.seatNumber === 5)!;
  assert.equal(realPlayer.isAI, false);
  assert.equal(realPlayer.name, '阿华');

  // 5. Test prompt builder
  const promptData = buildScriptPrompt('大厂加班夜');
  assert.ok(promptData.systemPrompt.includes('纯 JSON'));
  assert.ok(promptData.systemPrompt.includes('四大铁律'));
  assert.ok(promptData.prompt.includes('大厂加班夜'));

  // 6. Test generateUndercoverScript with mock LLM response
  let passedSeed: number | undefined = undefined;
  const mockChat = async (args: any) => {
    passedSeed = args?.seed;
    return { output: validJson, requestId: 'req_test_123' };
  };
  let parsedCallbackCalled = false;
  let parsedRequestId = '';
  const scriptRes = await generateUndercoverScript(mockChat, '深夜便利店', (script, reqId) => {
    parsedCallbackCalled = true;
    parsedRequestId = reqId || '';
  });
  assert.equal(scriptRes.theme, '深夜便利店');
  assert.equal(scriptRes.wordPair[0], '关东煮');
  assert.equal(parsedCallbackCalled, true);
  assert.equal(parsedRequestId, 'req_test_123');
  assert.ok(typeof passedSeed === 'number', 'generateUndercoverScript must supply dynamic random seed');

  // 7. Test generateUndercoverScript with broken output falls back to preset
  const brokenChat = async () => ({ output: '无法生成 JSON，发生了内部错误' });
  const fallbackRes = await generateUndercoverScript(brokenChat, '损坏测试');
  assert.ok(PRESET_SCRIPTS.some(p => p.theme === fallbackRes.theme), 'Must fall back to a preset script');
});

test('Game 3 Social Deduction: generatePuzzleForTheme and startNewGameWithSameTheme preserves NPCs while regenerating puzzles', async () => {
  const scriptJson = JSON.stringify({
    theme: '深夜便利店',
    wordPair: ['关东煮', '麻辣烫'],
    npcs: [
      { seatNumber: 1, name: '小陈', title: '值班店员', avatarEmoji: '🏪', personality: '大白话' },
      { seatNumber: 2, name: '阿杰', title: '减脂夜跑', avatarEmoji: '🏃‍♂️', personality: '大白话' },
      { seatNumber: 3, name: '强哥', title: '外卖老哥', avatarEmoji: '🛵', personality: '大白话' },
      { seatNumber: 4, name: '菲菲', title: '合租女孩', avatarEmoji: '🥢', personality: '大白话' },
    ],
  });
  const parsed = parseScriptJson(scriptJson)!;
  const game = initUndercoverGameFromScript(parsed);

  assert.equal(game.theme, '深夜便利店');
  assert.equal(game.players.find(p => p.seatNumber === 1)?.name, '小陈');

  // Test startNewGameWithSameTheme with a new word pair
  const newGame = startNewGameWithSameTheme(game, ['三角饭团', '肉夹馍']);
  assert.equal(newGame.theme, '深夜便利店');
  assert.deepEqual(newGame.wordPair, ['三角饭团', '肉夹馍']);
  assert.equal(newGame.players.length, 5);
  // NPCs are preserved!
  assert.equal(newGame.players.find(p => p.seatNumber === 1)?.name, '小陈');
  assert.equal(newGame.players.find(p => p.seatNumber === 2)?.name, '阿杰');
  assert.equal(newGame.players.find(p => p.seatNumber === 3)?.name, '强哥');
  assert.equal(newGame.players.find(p => p.seatNumber === 4)?.name, '菲菲');
  assert.equal(newGame.players.find(p => p.seatNumber === 5)?.name, '阿华');

  // One player is undercover and holds undercover word
  const undercovers = newGame.players.filter(p => p.role === 'undercover');
  assert.equal(undercovers.length, 1);
  const civilians = newGame.players.filter(p => p.role === 'civilian');
  assert.equal(civilians.length, 4);

  // Test generatePuzzleForTheme
  const mockChat = async () => ({
    output: '{"wordPair": ["蒸包", "烤肠"], "commonTraits": "便利店热柜食物", "differenceTraits": "包子面食烤肠肉食"}',
  });
  const puzzle = await generatePuzzleForTheme(mockChat, '深夜便利店', [['关东煮', '麻辣烫']], ['小陈', '阿杰']);
  assert.deepEqual(puzzle.wordPair, ['蒸包', '烤肠']);
  assert.equal(puzzle.commonTraits, '便利店热柜食物');
});

test('Game 3 Social Deduction: Speaking order starts randomly, preserves fixed start seat across rounds, and flows clockwise', () => {
  const allSeats = [1, 2, 3, 4, 5];

  // 1. Forced starting seat 5 (human player starts)
  const order5 = generateRandomSpeakingOrder(allSeats, 5);
  assert.deepEqual(order5, [5, 1, 2, 3, 4], 'Seat 5 start must progress circularly [5, 1, 2, 3, 4]');

  // 2. Forced starting seat 4 (Meng Meng starts)
  const order4 = generateRandomSpeakingOrder(allSeats, 4);
  assert.deepEqual(order4, [4, 5, 1, 2, 3], 'Seat 4 start must progress circularly [4, 5, 1, 2, 3]');

  // 3. Forced starting seat 1 (Xiao Lin starts)
  const order1 = generateRandomSpeakingOrder(allSeats, 1);
  assert.deepEqual(order1, [1, 2, 3, 4, 5]);

  // 4. Circular progression after seat 2 was eliminated ([1, 3, 4, 5])
  const aliveAfterElim = [1, 3, 4, 5];
  const orderAfterElim = generateRandomSpeakingOrder(aliveAfterElim, 4);
  assert.deepEqual(orderAfterElim, [4, 5, 1, 3], 'Eliminated seat 2 must be bypassed smoothly');

  // 5. Random generation produces valid permutation of all alive seats
  const randomOrder = generateRandomSpeakingOrder(allSeats);
  assert.equal(randomOrder.length, 5);
  assert.equal(new Set(randomOrder).size, 5);
  for (const s of allSeats) {
    assert.ok(randomOrder.includes(s));
  }

  // 6. Test randomness: over 50 iterations, multiple seats must start (not hardcoded to seat 1)
  const startingSeats = new Set<number>();
  for (let i = 0; i < 50; i++) {
    const o = generateRandomSpeakingOrder(allSeats);
    startingSeats.add(o[0]);
  }
  assert.ok(startingSeats.size >= 3, `Expected at least 3 different starting seats across 50 runs, got: ${Array.from(startingSeats).join(',')}`);

  // 7. initUndercoverGame initializes speakingOrder and preserves firstSpeakerSeat
  const game = initUndercoverGame(undefined, undefined, undefined, 2);
  assert.equal(game.firstSpeakerSeat, 2);
  assert.deepEqual(game.speakingOrder, [2, 3, 4, 5, 1]);

  // 8. resolveVoting preserves fixed firstSpeakerSeat across rounds if that player survives
  // Eliminate seat 3 (not the first speaker)
  const elimSeat3Votes = game.players.map(p => ({
    voterSeat: p.seatNumber,
    voterName: p.name,
    targetSeat: 3,
    targetName: '老王',
    reason: '可疑',
  }));
  const { nextState: r2State } = resolveVoting(game, elimSeat3Votes);
  assert.equal(r2State.firstSpeakerSeat, 2, 'firstSpeakerSeat must remain 2');
  assert.deepEqual(r2State.speakingOrder, [2, 4, 5, 1], 'Round 2 speaking order must still start with seat 2');

  // 9. When first speaker (seat 2) is eliminated, smooth clockwise shift to seat 4
  const elimSeat2Votes = r2State.players.filter(p => !p.isEliminated).map(p => ({
    voterSeat: p.seatNumber,
    voterName: p.name,
    targetSeat: 2,
    targetName: '阿杰',
    reason: '首发位嫌疑最大',
  }));
  const { nextState: r3State } = resolveVoting(r2State, elimSeat2Votes);
  assert.deepEqual(r3State.speakingOrder, [4, 5, 1], 'Speaking order smoothly shifts clockwise to next surviving seat (4)');
});

