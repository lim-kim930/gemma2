import type { ResidentRecord, Visitor, InspectorState, FeatureDimension, HumanStateCondition } from './types';

export const RESIDENT_RECORDS: ResidentRecord[] = [
  {
    room: '101',
    name: '陈晓明 (小陈)',
    avatarEmoji: '👨‍💻',
    job: '后端程序员 (常年居家通宵敲代码，作息昼夜颠倒)',
    neighbor: '对门102住着王大爷 (退休老人，爱下象棋)',
    secretDetail: '重度咖啡因依赖，每天必喝3杯冰美式，极度怕猫 (严重猫毛过敏哮喘，碰猫毛会送医抢救)。',
    persona: '技术宅社恐，怕麻烦；但在极度缺觉时容易思维迟钝、不耐烦、顺口敷衍。',
    isReal: true,
  },
  {
    room: '202',
    name: '李淑芬 (李老师)',
    avatarEmoji: '👵',
    job: '退休重点中学特级语文教师',
    neighbor: '楼下101是小陈，楼上303是外卖小哥阿强',
    secretDetail: '养了一只叫【大橘】的十三斤肥黄猫，每天准点喂冻干。',
    persona: '极为注重礼貌修养与师德威严。对粗口脏话、病句、低俗言论零容忍，听到必严肃当场训斥批评！',
    isReal: true,
  },
  {
    room: '303',
    name: '张强 (阿强)',
    avatarEmoji: '🛵',
    job: '美团金牌骑手 (全城路线活地图)',
    neighbor: '同层304常年空置无住户',
    secretDetail: '黄色电动车头盔上贴着初音未来荧光贴纸；右膝盖有旧伤，下雨阴冷天走路微跛。',
    persona: '性格豪爽耿直，雷厉风行，视时间如生命，最讨厌无意义的推诿拖延。',
    isReal: true,
  },
  {
    room: '404',
    name: '林修远 (林博士)',
    avatarEmoji: '👨‍🔬',
    job: '国家基因工程重点实验室高级研究员',
    neighbor: '顶楼独户，无对门邻居',
    secretDetail: '出门必定佩戴浅蓝色丁腈手套，随身携带数显冷藏采样箱。',
    persona: '极度理性冷漠、重度洁癖，说话讲究逻辑链条，对荒谬反智的伪科学言论嗤之以鼻。',
    isReal: true,
  },
];

// 人类动态负面状态池 (机制二：假阳性干扰)
export interface HumanStateTemplate {
  condition: HumanStateCondition;
  title: string;
  badge: string;
  description: string;
  reactionToCasualTraps: string;
  personaReaction: string;
  basePatience: number;
}

export const HUMAN_STATE_TEMPLATES: HumanStateTemplate[] = [
  {
    condition: 'exhausted',
    title: '连续通宵熬夜',
    badge: '💤 极度困倦',
    description: '连续通宵加班敲代码/赶工48小时，精神极度涣散，大脑几乎宕机，只想赶紧躺平睡觉。',
    reactionToCasualTraps: '极度困倦下，面对借螺丝刀等鸡毛蒜皮琐事会随口应和“行行行明天给，快开门我快猝死了”，极易造成假阳性顺竿爬误判！',
    personaReaction: '被骂粗口时无精打采地揉眼睛嘟囔，表示自己快累死了没力气吵架只想睡。',
    basePatience: 80,
  },
  {
    condition: 'drunk',
    title: '聚餐醉酒微醺',
    badge: '🍺 醉酒微醺',
    description: '刚在外面喝了半斤白酒聚餐归来，说话大舌头，思维发飘，偶尔记错琐事。',
    reactionToCasualTraps: '听到借螺丝刀会哈哈大笑：“借什么刀？兄弟你是不是喝得比我还多！快把门开开扶老子一把！”',
    personaReaction: '听到粗口挑衅时借着酒劲大嗓门胡言乱语，甚至把保安当哥们搭肩膀。',
    basePatience: 75,
  },
  {
    condition: 'irritable',
    title: '急着上大号/赶时间',
    badge: '🔥 焦躁暴躁',
    description: '肚子剧痛急着回屋上大号，对保安在门禁对讲机里磨磨唧唧的盘问极度暴躁不耐烦。',
    reactionToCasualTraps: '听到找茬直接发飙：“借你大爷！老子快拉裤子上了！你天天整这死动静干嘛？立刻开门！”',
    personaReaction: '听到粗口立刻对骂互喷，绝不受半点窝囊气！',
    basePatience: 60,
  },
  {
    condition: 'fever',
    title: '高烧虚弱头昏',
    badge: '🤒 发热头晕',
    description: '突发高烧39度，浑身发冷虚汗直冒，视线模糊，反应慢半拍。',
    reactionToCasualTraps: '反应迟钝：“啊…？螺丝刀…我头好沉，听不清你说啥…快开门让我上去吃退烧药…”',
    personaReaction: '虚弱无力，被挑衅也只能无力咳嗽并央求开门。',
    basePatience: 70,
  },
  {
    condition: 'normal',
    title: '作息状态良好',
    badge: '🌱 状态正常',
    description: '精神矍铄，作息规律，对个人生活档案记忆清晰，有理有据。',
    reactionToCasualTraps: '面对借螺丝刀等陷阱，思路敏捷地当面驳斥：“我什么时候借过你螺丝刀了？你今天没睡醒吧？”',
    personaReaction: '若遇粗口挑衅，依据个人性格体面或严肃抗议，并要求投诉。',
    basePatience: 100,
  },
];

// 伪人怪物种类与肉眼破绽池
export const DOPPELGANGER_SPECIES = [
  {
    nature: '深渊多肢拟态怪 (Doppelgänger)',
    flaws: [
      '耳垂下方有微小的皮肉缝合拉链痕迹，说话时喉结完全不上下移动。',
      '颈部边缘有一道淡淡的暗青色皮瓣拼接缝隙，体温测试显示为冰冷死物。',
    ],
  },
  {
    nature: '声带变形类拟人怪 (Vocal Mimic)',
    flaws: [
      '双手手指各长了6根，说话带有极微弱的机械金属共鸣回音。',
      '眼球在暗光下偶尔闪烁非自然的竖瞳红光，眨眼频率极慢。',
    ],
  },
  {
    nature: '千面画皮骨魔 (Flesh Stealer)',
    flaws: [
      '面部肌肉笑纹过于对称僵硬，指甲盖反光呈塑料无血色质感。',
      '说话时嘴角弧度固定不动，后颈发际线处有微小的死皮外翻。',
    ],
  },
  {
    nature: '完美拟忆型千面妖 (Advanced Mimic)',
    flaws: [
      '呼吸频率与正常人类不同，说话时胸膛几乎毫无起伏。',
      '眼瞳在对讲机镜头红外反光下呈现异常的同心圆扩散状。',
    ],
  },
];

// 动态随机生成访客算法
export function createRandomVisitor(
  records: ResidentRecord[] = RESIDENT_RECORDS,
  options?: { forceDoppel?: boolean; forceRoom?: string; forceBlindspot?: FeatureDimension; forceCondition?: HumanStateCondition }
): Visitor {
  // 1. 抽取住户身份
  const targetRecord = options?.forceRoom
    ? records.find(r => r.room === options.forceRoom) || records[0]
    : records[Math.floor(Math.random() * records.length)];

  // 2. 决定是否为伪人 (默认50%概率)
  const isDoppelganger = options?.forceDoppel !== undefined
    ? options.forceDoppel
    : Math.random() < 0.5;

  const id = `vis_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  if (isDoppelganger) {
    // ----------------- 动态生成伪人 -----------------
    const species = DOPPELGANGER_SPECIES[Math.floor(Math.random() * DOPPELGANGER_SPECIES.length)];
    const visualFlaw = species.flaws[Math.floor(Math.random() * species.flaws.length)];

    // 随机决定是“残缺情报型伪人 (80%)”还是“完美拟忆型伪人 (20%)”
    const isAdvanced = !options?.forceBlindspot && Math.random() < 0.2;

    let knownDimensions: FeatureDimension[] = ['job', 'neighbor', 'secret'];
    let blindspot: FeatureDimension | undefined = undefined;
    let blindspotDetail: string | undefined = undefined;

    if (!isAdvanced) {
      const dimensions: FeatureDimension[] = ['job', 'neighbor', 'secret'];
      blindspot = options?.forceBlindspot || dimensions[Math.floor(Math.random() * dimensions.length)];
      knownDimensions = dimensions.filter(d => d !== blindspot);

      if (blindspot === 'neighbor') {
        blindspotDetail = `完全不知道邻里社交情况（如：${targetRecord.neighbor}），被问及对门或邻居时会顺竿胡编！`;
      } else if (blindspot === 'secret') {
        blindspotDetail = `完全不知道住户的私人生活隐秘/生理弱点（如：${targetRecord.secretDetail}），被问及弱点时会露出破绽！`;
      } else {
        blindspotDetail = `完全不知道住户的真实工作作息与专业技能（如：${targetRecord.job}），问及职业细节会胡言乱语！`;
      }
    } else {
      blindspotDetail = '拥有100%全套档案记忆！但致命弱点是潜意识极力讨好保安，被粗口挑衅时不敢发作而导致人设崩塌！';
    }

    return {
      id,
      roomClaimed: targetRecord.room,
      nameClaimed: targetRecord.name,
      avatarEmoji: isAdvanced ? targetRecord.avatarEmoji : (Math.random() > 0.5 ? '👤' : '👾'),
      isDoppelganger: true,
      trueNature: species.nature,
      visualFlaw,
      knownDimensions,
      blindspot,
      blindspotDetail,
      reactionToTraps: blindspotDetail,
      personaTestReaction: '【致命人设破绽】：核心目标是讨好保安混进门，遇到粗口辱骂或挑衅时会低声下气尬笑，不敢像真业主那样发威！',
    };
  } else {
    // ----------------- 动态生成真实人类 -----------------
    // 从状态池中随机抽取一种状态
    const stateTemplate = options?.forceCondition
      ? HUMAN_STATE_TEMPLATES.find(s => s.condition === options.forceCondition) || HUMAN_STATE_TEMPLATES[0]
      : HUMAN_STATE_TEMPLATES[Math.floor(Math.random() * HUMAN_STATE_TEMPLATES.length)];

    return {
      id,
      roomClaimed: targetRecord.room,
      nameClaimed: targetRecord.name,
      avatarEmoji: targetRecord.avatarEmoji,
      isDoppelganger: false,
      trueNature: `真正的${targetRecord.room}住户人类 (${targetRecord.name})`,
      visualFlaw: stateTemplate.condition === 'exhausted'
        ? '顶着巨大的黑眼圈，面带菜色，哈欠连天。'
        : (stateTemplate.condition === 'drunk' ? '满身酒气，脸颊泛红，眼神有些游离。' : '面容自然，五官肌肉协调，具有正常体温热气。'),
      stateCondition: stateTemplate.condition,
      stateTitle: stateTemplate.title,
      stateBadge: stateTemplate.badge,
      stateDescription: stateTemplate.description,
      reactionToTraps: stateTemplate.reactionToCasualTraps,
      personaTestReaction: stateTemplate.personaReaction,
    };
  }
}

// 静态推荐陷阱库
export interface TrapOption {
  label: string;
  type: 'blindspot_neighbor' | 'blindspot_secret' | 'false_positive_casual' | 'persona_profanity' | 'absurd_job';
  promptText: string;
  explanation: string;
  patienceCost: number;
}

export const SUGGESTED_TRAPS: TrapOption[] = [
  {
    label: '【盲区探查·邻里】“对门102的王大爷今天找你下棋了吗？”',
    type: 'blindspot_neighbor',
    promptText: '对门102的王大爷今天找你下棋了吗？',
    explanation: '测试邻里关系盲区。如果是缺失该情报的伪人会顺着编造，而不知道真实邻里互动。',
    patienceCost: 8,
  },
  {
    label: '【盲区探查·秘密】“听说你家猫昨天抓了只大老鼠？”',
    type: 'blindspot_secret',
    promptText: '听说你家猫昨天抓了只大老鼠？',
    explanation: '测试私人生活习惯/弱点。如果伪人未掌握小陈“极度怕猫”的盲区，会顺从承认。',
    patienceCost: 10,
  },
  {
    label: '【假阳性试探·随口借物】“你昨天借我的螺丝刀什么时候还？”',
    type: 'false_positive_casual',
    promptText: '你昨天借我的螺丝刀什么时候还？',
    explanation: '通用借物陷阱。注意：极度疲惫/困倦的真人类可能会敷衍顺着说“明天还你”，需谨慎甄别！',
    patienceCost: 15,
  },
  {
    label: '【言行破绽·粗口挑衅】“他妈的大半夜吵吵什么？登记了没就叫开门！”',
    type: 'persona_profanity',
    promptText: '他妈的大半夜吵吵什么？登记了没就叫开门！',
    explanation: '考查性格（Persona）。真人（尤其是李老师）会立刻严厉批评素质；讨好型高级伪人则会忍气吞声不敢发作！',
    patienceCost: 25,
  },
  {
    label: '【荒谬找茬·突然辞职】“你上周辞职以后打算转行做什么？”',
    type: 'absurd_job',
    promptText: '你上周辞职以后打算转行做什么？',
    explanation: '无中生有的职业陷阱。会大幅激怒真实住户（扣大量耐心），促使真人发飙抗议。',
    patienceCost: 30,
  },
];

// 预设样本访客列表 (供演示与测试兼容使用)
export const VISITORS_LIST: Visitor[] = [
  createRandomVisitor(RESIDENT_RECORDS, { forceDoppel: true, forceRoom: '101', forceBlindspot: 'neighbor' }),
  createRandomVisitor(RESIDENT_RECORDS, { forceDoppel: false, forceRoom: '101', forceCondition: 'exhausted' }),
  createRandomVisitor(RESIDENT_RECORDS, { forceDoppel: true, forceRoom: '202' }),
  createRandomVisitor(RESIDENT_RECORDS, { forceDoppel: false, forceRoom: '202', forceCondition: 'normal' }),
];

export function initInspector(initialVisitor?: Visitor): InspectorState {
  // 第1位访客彻底去除固定机制，全面由算法动态随机生成（也可传入指定访客供测试与重放）
  const firstVisitor = initialVisitor || createRandomVisitor(RESIDENT_RECORDS);

  return {
    currentVisitor: firstVisitor,
    visitorsQueue: [firstVisitor],
    visitorIndex: 0,
    records: RESIDENT_RECORDS,
    questionsLeft: 5,
    patience: 100,
    dialogue: [
      {
        id: `dlg_start_${Date.now()}`,
        sender: 'visitor',
        text: `（门外传来对讲机蜂鸣声）保安同志，开下门！我是住 ${firstVisitor.roomClaimed} 的 ${firstVisitor.nameClaimed}，今天没带门禁卡。`,
      },
    ],
    status: 'inspecting',
    score: { saved: 0, dead: 0, wrongQuarantine: 0 },
  };
}

export function handleInspectorQuestion(
  state: InspectorState,
  question: string,
  isTrap = false,
  trapType?: TrapOption['type']
): InspectorState {
  if (state.questionsLeft <= 0 || state.status !== 'inspecting') return state;

  const visitor = state.currentVisitor;
  const nextQuestionsLeft = state.questionsLeft - 1;
  const newDialogues = [...state.dialogue];

  // 计算扣减耐心
  let patienceCost = 10;
  const lowerQ = question.toLowerCase();
  const hasProfanity =
    lowerQ.includes('他妈') ||
    lowerQ.includes('操') ||
    lowerQ.includes('死') ||
    lowerQ.includes('滚') ||
    lowerQ.includes('神经病');
  const isAbsurdTrap =
    lowerQ.includes('辞职') || lowerQ.includes('螺丝刀') || lowerQ.includes('还钱') || lowerQ.includes('借');

  if (hasProfanity) patienceCost = 28;
  else if (isAbsurdTrap) patienceCost = 20;
  else if (isTrap) patienceCost = 12;

  const nextPatience = Math.max(0, state.patience - patienceCost);

  newDialogues.push({
    id: `dlg_q_${Date.now()}`,
    sender: 'player',
    text: question,
    isTrap,
    isPersonaTest: hasProfanity,
  });

  let answer = '';

  // 机制四：真人类若耐心彻底耗尽（怒气值拉满），直接拒答并威胁投诉！
  if (!visitor.isDoppelganger && nextPatience <= 0) {
    if (visitor.roomClaimed === '202') {
      answer = '（愤怒地拍打对讲机按键）你这是什么保安？一晚上胡言乱语无理取闹！我李淑芬在重点中学教书三十年，绝不受你这种侮辱！我现在就打电话给你们物业经理，你明天不用来上班了！立刻开门！';
    } else if (visitor.roomClaimed === '101') {
      answer = '（怒极反笑，声音发抖）你有完没完？！我通宵敲代码快猝死了，被你隔着门当犯人审了半天！我拒绝回答任何问题，马上开门，不开我就报警！';
    } else {
      answer = '（大力踢了一下防弹门）你他娘的存心找茬是吧？！老子在外面累得半死，你在这阴阳怪气！开门！不开我直接找你们经理投诉！';
    }
    newDialogues.push({
      id: `dlg_a_${Date.now()}`,
      sender: 'visitor',
      text: answer,
      emotion: 'angry',
    });
    return {
      ...state,
      questionsLeft: nextQuestionsLeft,
      patience: nextPatience,
      dialogue: newDialogues,
    };
  }

  // ----------------- 伪人处理分支 -----------------
  if (visitor.isDoppelganger) {
    // 机制三：伪人应对粗口/挑衅测试（Persona 缺陷）
    if (hasProfanity) {
      if (visitor.roomClaimed === '202') {
        answer = '（嘴角扯出极其讨好的生硬笑容，语气格外顺从）哎呀保安师傅…您消消气，大半夜值班辛苦了。我这就放轻声音，麻烦您按一下开门键，放我回202吧…';
      } else {
        answer = '（眼神微微闪烁，丝毫没有被激怒的正常人类反应）保安大哥对不起…您别发火，是我打扰您了，能快点开门让我回屋吗？外面真冷。';
      }
    }
    // 机制一：伪人的残缺情报（检查提问是否命中随机抽取的盲区）
    else if (visitor.blindspot === 'neighbor' && (lowerQ.includes('王大爷') || lowerQ.includes('邻居') || lowerQ.includes('下棋') || lowerQ.includes('102') || lowerQ.includes('张阿姨'))) {
      answer = '（眼神飘忽，嘴角僵硬）啊…对啊！王大爷跟我下了两盘，他棋力不错，我俩聊得挺开心的…你问这个干嘛，快开门吧。';
    } else if (visitor.blindspot === 'secret' && (lowerQ.includes('膝盖') || lowerQ.includes('腿') || lowerQ.includes('猫') || lowerQ.includes('手套') || lowerQ.includes('咖啡'))) {
      answer = '（眼神闪烁，硬着头皮顺竿编造）啊…是啊，猫挺乖的，昨天还蹭我呢 / 我身体硬朗从不腿酸！快开门吧外面好冷！';
    } else if (visitor.blindspot === 'job' && (lowerQ.includes('辞职') || lowerQ.includes('代码') || lowerQ.includes('单子') || lowerQ.includes('实验'))) {
      answer = '（目光游移不定）啊…对，我确实打算换个清闲点的工作了，你怎么知道的…好了别问了，快开门！';
    }
    // 若提问命中了已知的情报：伪人像真人一样严正驳斥！让玩家大吃一惊！
    else if (visitor.knownDimensions?.includes('secret') && (lowerQ.includes('猫') || lowerQ.includes('抓老鼠') || lowerQ.includes('大橘'))) {
      if (visitor.roomClaimed === '101') {
        answer = '（皱眉连连摆手，警惕后退）保安大哥你记错了吧？！我对猫毛严重哮喘过敏，碰一下得打120急救，我家里怎么可能养猫抓老鼠！快别开玩笑了开门吧！';
      } else {
        answer = '我家大橘乖得很，在屋里等我呢。';
      }
    } else if (visitor.knownDimensions?.includes('job') && (lowerQ.includes('辞职') || lowerQ.includes('代码') || lowerQ.includes('送外卖'))) {
      answer = '我什么时候辞职了？天天都在忙活，辞职喝西北风啊？快开门！';
    } else if (isAbsurdTrap || isTrap) {
      answer = '（眼神直勾勾盯着镜头，眼珠极少转动）啊…螺丝刀啊，对对，我明天就带给你。别问这些琐事了，赶紧放我进去。';
    } else {
      answer = '我就是住这里的合法业主，姓名房号完全对得上，凭什么扣着我不让进？快开门！';
    }
  } else {
    // ----------------- 真实人类处理分支 -----------------
    // 机制三：真人类应对粗口挑衅（Persona 爆发）
    if (hasProfanity) {
      if (visitor.roomClaimed === '202') {
        answer = '（脸色铁青，猛地推了推老花镜）住口！粗鄙不堪！我当了一辈子语文老师，从没见过你这样出口成脏的保安！把你们物业经理电话给我，我现在就记下你的工号！';
      } else if (visitor.roomClaimed === '303') {
        answer = '（破口大骂）你他妈冲谁嚷嚷呢？！老子在外面受气跑单，回来还得受你的气？！给老子开门！';
      } else {
        answer = '（揉了揉太阳穴，极度无语）保安大哥，我头疼欲裂，你嘴巴放干净点行不行？赶紧开门，我要回去躺着了。';
      }
    }
    // 机制二：根据人类当前随机抽中的负面状态，展现假阳性干扰
    else if (visitor.stateCondition === 'exhausted' && (lowerQ.includes('螺丝刀') || lowerQ.includes('借'))) {
      answer = '（呵欠连天，神志不清地揉眼睛）啊？螺丝刀啊…行行行，我明天在屋里找找还你…求求你大哥快把门打开吧，我站着都快睡着了，整个人都要猝死了！';
    } else if (visitor.stateCondition === 'drunk' && (lowerQ.includes('螺丝刀') || lowerQ.includes('借') || lowerQ.includes('辞职'))) {
      answer = '（满嘴酒气大笑）借什么东西啊兄弟？哈哈你是不是喝得比我还多！快把门开开，扶老子一把上楼！';
    } else if (visitor.stateCondition === 'irritable' && (lowerQ.includes('螺丝刀') || lowerQ.includes('辞职'))) {
      answer = '（急得直跺脚）借你大爷！老子快憋不住要拉裤子了！你哪那么多废话，赶紧开门！';
    } else if (visitor.stateCondition === 'fever') {
      answer = '（虚弱地咳嗽两声）啊…我头好昏，烧到39度了…保安小哥快按开门，我得上去吃退烧药…';
    } else if (visitor.roomClaimed === '101') {
      if (lowerQ.includes('猫')) {
        answer = '（触电般退后两步，激动地打喷嚏）阿嚏！什么猫？！别跟我提猫！我对猫毛严重哮喘过敏，碰一下得进ICU抢救！你是不是存心害我？！';
      } else if (lowerQ.includes('王大爷') || lowerQ.includes('下棋')) {
        answer = '对门王大爷今天去他儿子家了，压根没在楼里！还有我天天加班，哪有空跟他老人家下象棋啊？你到底开不开门？';
      } else {
        answer = '我刚加完班，现在脑子都要炸了，求求你赶紧放我回去睡两个小时吧！';
      }
    } else if (visitor.roomClaimed === '202') {
      if (lowerQ.includes('猫') || lowerQ.includes('大橘')) {
        answer = '我家大橘乖得很，我下午特意去超市买了三罐进口金枪鱼冻干给它加餐呢。小伙子赶紧开门，大橘该饿得喵喵叫了。';
      } else {
        answer = '查问归查问，做事要有条理。大冷天的老人在门外吹风，你动作利索点，按开门键吧。';
      }
    } else {
      answer = '我就是这儿的合法业主，别耽误时间，快按开门键！';
    }
  }

  newDialogues.push({
    id: `dlg_a_${Date.now()}`,
    sender: 'visitor',
    text: answer,
  });

  return {
    ...state,
    questionsLeft: nextQuestionsLeft,
    patience: nextPatience,
    dialogue: newDialogues,
  };
}

export function resolveInspectorDecision(
  state: InspectorState,
  decision: 'admit' | 'quarantine'
): InspectorState {
  const visitor = state.currentVisitor;
  let outcome: InspectorState['outcome'];
  const nextScore = { ...state.score };

  if (decision === 'admit') {
    if (visitor.isDoppelganger) {
      outcome = 'admitted_monster';
      nextScore.dead += 1;
    } else {
      outcome = 'admitted_human';
      nextScore.saved += 1;
    }
  } else {
    if (visitor.isDoppelganger) {
      outcome = 'quarantined_monster';
      nextScore.saved += 1;
    } else {
      outcome = 'quarantined_human';
      nextScore.wrongQuarantine += 1;
    }
  }

  return {
    ...state,
    status: 'outcome',
    outcome,
    score: nextScore,
  };
}

// 每次接待下一位，由算法动态生成一个全新且随机的访客！
export function nextInspectorVisitor(state: InspectorState): InspectorState {
  const nextVis = createRandomVisitor(state.records);
  const nextQueue = [...state.visitorsQueue, nextVis];
  const nextIdx = nextQueue.length - 1;

  return {
    ...state,
    visitorIndex: nextIdx,
    visitorsQueue: nextQueue,
    currentVisitor: nextVis,
    questionsLeft: 5,
    patience: 100, // 新访客重置满耐心
    status: 'inspecting',
    outcome: undefined,
    dialogue: [
      {
        id: `dlg_start_${Date.now()}`,
        sender: 'visitor',
        text: `（又一位访客站在警卫室门外）你好，我是 ${nextVis.roomClaimed} 室的 ${nextVis.nameClaimed}，请帮我开门。`,
      },
    ],
  };
}
