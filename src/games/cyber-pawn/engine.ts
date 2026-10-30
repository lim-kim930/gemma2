import type { Customer, ItemFlaw, NegotiationMessage, PawnShopState } from './types';
import { CATALOG_ITEMS } from './catalog';

export function initPawnShop(): PawnShopState {
  const customers = JSON.parse(JSON.stringify(CATALOG_ITEMS)) as Customer[];
  const firstCustomer = customers[0];

  const welcomeMessage: NegotiationMessage = {
    id: `msg_welcome_${Date.now()}`,
    sender: 'customer',
    text: `掌柜的你好啊！瞧瞧我带来的这件无价之宝【${firstCustomer.item.name}】！${firstCustomer.item.claimedHistory} 开个实诚价，${firstCustomer.initialAskPrice} 元，你看怎样？`,
    emotion: 'confident',
    timestamp: Date.now(),
  };

  return {
    day: 1,
    maxDays: 5,
    cash: 5000,
    reputation: 100,
    inventory: [],
    customerIndex: 0,
    customersToday: customers,
    currentCustomer: firstCustomer,
    dialogueHistory: [welcomeMessage],
    status: 'negotiating',
    todayProfit: 0,
  };
}

export interface BargainResult {
  nextState: PawnShopState;
  dealAccepted: boolean;
  customerWalked: boolean;
  message: string;
}

export function submitOffer(state: PawnShopState, offerPrice: number): BargainResult {
  const customer = state.currentCustomer;
  if (!customer || state.status !== 'negotiating') {
    return { nextState: state, dealAccepted: false, customerWalked: false, message: '当前没有交易' };
  }

  const updatedCustomer = { ...customer };
  const logs = [...state.dialogueHistory];

  // Record player's offer
  logs.push({
    id: `msg_offer_${Date.now()}`,
    sender: 'player',
    text: `【报价出价】老板，我最多出 ${offerPrice} 元，卖不卖？`,
    timestamp: Date.now(),
  });

  // Check if player has enough cash
  if (offerPrice > state.cash) {
    logs.push({
      id: `msg_err_${Date.now()}`,
      sender: 'system',
      text: `⚠️ 当铺现金额度不足！你只有 ${state.cash} 元。`,
      timestamp: Date.now(),
    });
    return {
      nextState: { ...state, dialogueHistory: logs },
      dealAccepted: false,
      customerWalked: false,
      message: '现金不足',
    };
  }

  // Check against customer's secret bottom line
  if (offerPrice >= updatedCustomer.secretBottomLine) {
    // Deal accepted!
    updatedCustomer.emotion = 'delighted';
    logs.push({
      id: `msg_deal_${Date.now()}`,
      sender: 'customer',
      text: `成交！${offerPrice} 元归我，宝贝归你了！掌柜的爽快人！`,
      thinking: '<thought> 哈哈！终于把这件脱手了，这价格比我心理底线高多了！ </thought>',
      emotion: 'delighted',
      timestamp: Date.now(),
    });

    const isTrueTreasure = !customer.item.isScam && customer.item.realMarketValue > offerPrice;
    const isScammed = customer.item.isScam && offerPrice > customer.item.realMarketValue;

    let profit = customer.item.realMarketValue - offerPrice;
    let repChange = isTrueTreasure ? +10 : isScammed ? -5 : 0;

    logs.push({
      id: `msg_appraisal_${Date.now()}`,
      sender: 'system',
      text: isTrueTreasure
        ? `💎【大漏检出！】经行市核验，该物品为真品！真实市场价值约 ${customer.item.realMarketValue} 元！预计净赚 ${profit} 元！`
        : isScammed
        ? `🚨【买到山寨假货】经检测该物品系严重伪造！实际只值 ${customer.item.realMarketValue} 元！本次收购亏损 ${Math.abs(profit)} 元！`
        : `📦【平价收购】经行市核验，实际市值 ${customer.item.realMarketValue} 元。`,
      timestamp: Date.now(),
    });

    return {
      nextState: {
        ...state,
        cash: state.cash - offerPrice,
        reputation: Math.max(0, state.reputation + repChange),
        inventory: [...state.inventory, { item: customer.item, buyPrice: offerPrice }],
        currentCustomer: updatedCustomer,
        dialogueHistory: logs,
        status: 'deal_done',
        todayProfit: state.todayProfit + profit,
      },
      dealAccepted: true,
      customerWalked: false,
      message: '交易成功！',
    };
  }

  // Offer is below secret bottom line
  if (updatedCustomer.guilt >= 80) {
    // Panicked customer tries to salvage
    updatedCustomer.emotion = 'nervous';
    const counterOffer = Math.floor((updatedCustomer.currentAskPrice + updatedCustomer.secretBottomLine) / 2);
    updatedCustomer.currentAskPrice = Math.max(updatedCustomer.secretBottomLine, counterOffer);

    logs.push({
      id: `msg_counter_${Date.now()}`,
      sender: 'customer',
      text: `别…别压得这么狠啊掌柜！再怎么说也是件工艺品不是？看在今天开张份上，降到 ${updatedCustomer.currentAskPrice} 元，真不能再低了！`,
      thinking: `<thought> 完蛋，破绽全被看光了…心理底线已经降到 ${updatedCustomer.secretBottomLine} 了，我必须尽量多挽回一点… </thought>`,
      emotion: 'nervous',
      timestamp: Date.now(),
    });

    return {
      nextState: {
        ...state,
        currentCustomer: updatedCustomer,
        dialogueHistory: logs,
      },
      dealAccepted: false,
      customerWalked: false,
      message: '顾客心虚降价',
    };
  }

  // Not panicked, check patience
  updatedCustomer.patience -= 30;
  if (updatedCustomer.patience <= 0) {
    // Customer walks away!
    updatedCustomer.emotion = 'leaving';
    logs.push({
      id: `msg_leave_${Date.now()}`,
      sender: 'customer',
      text: `打发要饭的呢？！才给 ${offerPrice} 块钱？拿回去给你自个留着用吧！不当了！(怒摔门而去)`,
      thinking: '<thought> 这当铺老板简直是在侮辱我，连三折都不到，根本毫无诚意！ </thought>',
      emotion: 'angry',
      timestamp: Date.now(),
    });

    return {
      nextState: {
        ...state,
        currentCustomer: updatedCustomer,
        dialogueHistory: logs,
        status: 'customer_left',
      },
      dealAccepted: false,
      customerWalked: true,
      message: '顾客摔门而去！',
    };
  }

  // Normal rejection with angry counter
  updatedCustomer.emotion = 'angry';
  const smallCut = Math.floor(updatedCustomer.currentAskPrice * 0.85);
  updatedCustomer.currentAskPrice = Math.max(updatedCustomer.secretBottomLine, smallCut);

  logs.push({
    id: `msg_angry_${Date.now()}`,
    sender: 'customer',
    text: `你这大刀砍得也太离谱了！(耐心值 -30，剩余: ${updatedCustomer.patience})。最低 ${updatedCustomer.currentAskPrice} 元，少一分都不卖！`,
    thinking: `<thought> 哼，想空手套白狼？我这宝物可不是大风刮来的，至少也得卖 ${updatedCustomer.secretBottomLine} 元！ </thought>`,
    emotion: 'angry',
    timestamp: Date.now(),
  });

  return {
    nextState: {
      ...state,
      currentCustomer: updatedCustomer,
      dialogueHistory: logs,
    },
    dealAccepted: false,
    customerWalked: false,
    message: '顾客拒绝过低出价',
  };
}

export function confrontWithFlaw(state: PawnShopState, flawId: string): PawnShopState {
  const customer = state.currentCustomer;
  if (!customer) return state;

  const flaw = customer.item.flaws.find(f => f.id === flawId);
  if (!flaw) return state;

  const updatedCustomer = { ...customer };
  const updatedItem = {
    ...customer.item,
    flaws: customer.item.flaws.map(f => f.id === flawId ? { ...f, discovered: true } : f),
  };
  updatedCustomer.item = updatedItem;

  const logs = [...state.dialogueHistory];

  // Player confronting
  logs.push({
    id: `msg_confront_${Date.now()}`,
    sender: 'player',
    text: `【质问瑕疵】老板，你解释解释这个【${flaw.label}】是怎么回事？放大镜下看得清清楚楚：“${flaw.clue}”！`,
    timestamp: Date.now(),
  });

  if (flaw.isDefect) {
    // Ironclad scam proof!
    updatedCustomer.caughtLying = true;
    updatedCustomer.guilt = 95;
    updatedCustomer.emotion = 'nervous';

    // Massive bottom-line collapse down to 10% ~ 20%!
    const originalPrice = customer.initialAskPrice;
    const collapsedBottom = Math.max(50, Math.floor(originalPrice * 0.1));
    updatedCustomer.secretBottomLine = collapsedBottom;
    updatedCustomer.currentAskPrice = Math.floor(originalPrice * 0.25);

    logs.push({
      id: `msg_flaw_resp_${Date.now()}`,
      sender: 'customer',
      text: `啊…这？！这这这…呃…这其实是…大秦的工匠提前两千年预言了Type-C！好吧好吧掌柜的我坦白！这就是现代高仿…您要是真心想要，1折起步您随便给点成本费得了！`,
      thinking: `<thought> 完了！被抓了个现行！全暴露了！心虚度直接拉满到 95%！底价必须暴跌到 ${collapsedBottom} 元，不然进局子就惨了！ </thought>`,
      emotion: 'nervous',
      timestamp: Date.now(),
    });
  } else {
    // Genuine item evidence
    updatedCustomer.emotion = 'delighted';
    updatedCustomer.guilt = Math.max(0, updatedCustomer.guilt - 10);
    logs.push({
      id: `msg_flaw_resp_${Date.now()}`,
      sender: 'customer',
      text: `哈哈！睁大眼睛看看吧！我就说是真货！这防伪镭射标签和原装芯片可是做不了假的！少于 ${updatedCustomer.currentAskPrice} 元你可休想捡漏！`,
      thinking: '<thought> 掌柜的自己帮我鉴出真品了！这下我底气更足了！绝对不能轻易降价！ </thought>',
      emotion: 'delighted',
      timestamp: Date.now(),
    });
  }

  return {
    ...state,
    currentCustomer: updatedCustomer,
    dialogueHistory: logs,
  };
}

export function questionCustomerOffline(state: PawnShopState, question: string): PawnShopState {
  const customer = state.currentCustomer;
  if (!customer) return state;

  const updatedCustomer = { ...customer };
  const logs = [...state.dialogueHistory];

  logs.push({
    id: `msg_q_${Date.now()}`,
    sender: 'player',
    text: question,
    timestamp: Date.now(),
  });

  const lowerQ = question.toLowerCase();
  const defectKeywords = ['义乌', '充电', 'usb', 'type-c', '老八', '汉堡', '酱油', '麦丽素', '巧克力', '热熔胶', '假', '山寨', '拼多多', '骗', '塑料'];
  const hasHitKeyword = defectKeywords.some(kw => lowerQ.includes(kw));

  if (hasHitKeyword && customer.item.isScam) {
    updatedCustomer.caughtLying = true;
    updatedCustomer.guilt = 90;
    updatedCustomer.emotion = 'nervous';
    updatedCustomer.secretBottomLine = Math.max(60, Math.floor(customer.initialAskPrice * 0.12));
    updatedCustomer.currentAskPrice = Math.floor(customer.initialAskPrice * 0.3);

    logs.push({
      id: `msg_a_${Date.now()}`,
      sender: 'customer',
      text: `（冷汗直流擦额头）掌…掌柜的真是行家啊！您怎么连这个都知道？！既然被您看破了，我也就不装了，给个两三折就当交个朋友转手给您了！`,
      thinking: `<thought> 糟糕！对方一语道破玄机！我的心虚度瞬间飙升，心理底线跌至 ${updatedCustomer.secretBottomLine} 元！ </thought>`,
      emotion: 'nervous',
      timestamp: Date.now(),
    });
  } else {
    // Normal response
    logs.push({
      id: `msg_a_${Date.now()}`,
      sender: 'customer',
      text: `掌柜的放心！我以人格担保，这绝对是祖传珍宝。要不是家里急着用钱周转，我怎么舍得拿到当铺来？`,
      thinking: `<thought> 掌柜还在试探我，稳住别慌，继续坚守目前的要价 ${updatedCustomer.currentAskPrice} 元。 </thought>`,
      emotion: updatedCustomer.guilt > 50 ? 'nervous' : 'confident',
      timestamp: Date.now(),
    });
  }

  return {
    ...state,
    currentCustomer: updatedCustomer,
    dialogueHistory: logs,
  };
}

export function nextCustomer(state: PawnShopState): PawnShopState {
  const nextIdx = state.customerIndex + 1;
  if (nextIdx >= state.customersToday.length) {
    return {
      ...state,
      status: 'day_ended',
    };
  }

  const nextCust = state.customersToday[nextIdx];
  const welcomeMessage: NegotiationMessage = {
    id: `msg_welcome_${Date.now()}`,
    sender: 'customer',
    text: `掌柜的在吗？我这有件好东西【${nextCust.item.name}】，${nextCust.item.claimedHistory} 开价 ${nextCust.initialAskPrice} 元！`,
    emotion: nextCust.emotion,
    timestamp: Date.now(),
  };

  return {
    ...state,
    customerIndex: nextIdx,
    currentCustomer: nextCust,
    dialogueHistory: [welcomeMessage],
    status: 'negotiating',
  };
}
