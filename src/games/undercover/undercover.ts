import type {
  SeatPlayer,
  SpeechEntry,
  UndercoverState,
  VoteDetail,
  RoundVoteRecord,
  AiSeatConfig,
  UndercoverScript,
} from './types';

export const WORD_PAIRS: [string, string][] = [
  ['螺蛳粉', '臭豆腐'],
  ['麦当劳', '肯德基'],
  ['微信', 'QQ'],
  ['加班', '摸鱼'],
  ['秋裤', '毛裤'],
  ['生化危机', '植物大战僵尸'],
  ['奥特曼', '铠甲勇士'],
  ['咖啡', '奶茶'],
  ['可乐', '雪碧'],
  ['吉他', '尤克里里'],
  ['辣椒', '芥末'],
  ['自行车', '电动车'],
  ['番茄酱', '甜辣酱'],
  ['口红', '唇膏'],
  ['牛肉干', '猪肉脯'],
  ['小黄鸭', '唐老鸭'],
  ['蜘蛛侠', '蝙蝠侠'],
  ['包子', '饺子'],
  ['羽毛球', '网球'],
  ['风扇', '空调'],
  ['眉毛', '睫毛'],
  ['西瓜', '哈密瓜'],
  ['洗发水', '沐浴露'],
  ['火锅', '麻辣烫'],
  ['太阳镜', '近视镜'],
  ['耳机', '音响'],
  ['铅笔', '自动铅笔'],
  ['台灯', '手电筒'],
  ['雨伞', '雨衣'],
];

export const AI_SEATS_CONFIG: AiSeatConfig[] = [
  {
    seatNumber: 1,
    name: '小林',
    title: '理性分析派',
    avatarEmoji: '🧐',
    personality: '说话客观平实，大白话，习惯从日常物理特征、用途或购买场景切入，不扯空话',
    suspectFocus: '重点排查【日常外观与物理特征】：对比存活候选人，谁对该事物的外观、质感或常见状态的描述和你的词最矛盾？',
  },
  {
    seatNumber: 2,
    name: '阿杰',
    title: '直率爽朗',
    avatarEmoji: '🧢',
    personality: '直来直去，大白话，接地气，喜欢聊大家平时的聚会、休闲或吃喝体验，语调自然轻松',
    suspectFocus: '重点排查【生活场景与使用场合】：对比存活候选人，谁说的使用场景或出现频率最脱离现实生活常理？',
  },
  {
    seatNumber: 3,
    name: '老王',
    title: '生活经验丰富',
    avatarEmoji: '🍵',
    personality: '沉稳务实，说话大白话，擅长结合过日子、家里厨房或柴米油盐的生活常识来描述',
    suspectFocus: '重点排查【购买渠道与过日子常识】：对比存活候选人，谁描述的日常价格、购买途径或生活用法最反常？',
  },
  {
    seatNumber: 4,
    name: '萌萌',
    title: '生活随和流',
    avatarEmoji: '🍓',
    personality: '口语化自然，喜欢聊气味、颜色或跟朋友逛街吃喝的第一反应，随和不做作',
    suspectFocus: '重点排查【气味口感与真实体验】：对比存活候选人，谁描述的味道、感官或实际体验和大家出入最大？',
  },
  // Seat 5 is Real Player (阿华 / 你，坐落于 4号大壮与 1号老张之间)
];

export const PRESET_SCRIPTS: UndercoverScript[] = [
  {
    theme: '深夜便利店',
    wordPair: ['关东煮', '麻辣烫'],
    commonTraits: '都是热气腾腾的带汤签子美食，夜宵常吃，食材丰富多样',
    differenceTraits: '关东煮汤底清淡偏日式在保温格子里按串拿；麻辣烫重油重辣按斤自选现煮',
    npcs: [
      {
        seatNumber: 1,
        name: '小陈',
        title: '夜班收银店员',
        avatarEmoji: '🏪',
        personality: '口语平实，习惯从保鲜期、清汤保温格、关店结账等便利店日常视角来描述',
        suspectFocus: '重点排查【便利店存放与保温常识】：谁把食物放置方式或加热场景说得违背常理就极其可疑！',
      },
      {
        seatNumber: 2,
        name: '阿杰',
        title: '减脂夜跑小哥',
        avatarEmoji: '🏃‍♂️',
        personality: '大白话直来直去，爱纠结热量高低、辣椒油多少、吃完会不会水肿',
        suspectFocus: '重点排查【热量与油脂分量】：谁要是把重油重辣或清淡低卡说反了，绝对是卧底！',
      },
      {
        seatNumber: 3,
        name: '强哥',
        title: '外卖骑手老哥',
        avatarEmoji: '🛵',
        personality: '说话接地气，擅长从打包盒汤汁容易洒、出餐速度、深夜接单频率切入',
        suspectFocus: '重点排查【打包与出餐场景】：谁说的包装形式或出餐方式脱离了外卖常识，就盯紧TA！',
      },
      {
        seatNumber: 4,
        name: '菲菲',
        title: '合租白领女孩',
        avatarEmoji: '🥢',
        personality: '口语随和自然，喜欢聊加班晚上下班跟室友凑单吃、蘸料调法与第一口暖胃感受',
        suspectFocus: '重点排查【日常吃法与蘸料调配】：谁描述的吃法习惯和大家格格不入，就投TA！',
      },
    ],
  },
  {
    theme: '大厂加班夜',
    wordPair: ['现磨咖啡', '外卖奶茶'],
    commonTraits: '都是办公室桌上最常见的杯装饮品，下午或晚上提神解压首选',
    differenceTraits: '咖啡苦口偏酸提神抗疲劳；奶茶偏甜带珍珠椰果小料重在犒劳解压',
    npcs: [
      {
        seatNumber: 1,
        name: '老林',
        title: '架构师老兵',
        avatarEmoji: '☕',
        personality: '严谨克制大白话，习惯从提神抗疲劳时长、工位专用马克杯和代码编译等待来描述',
        suspectFocus: '重点排查【提神功能与饮用频次】：谁把饮品带来的生理状态或工位场景说偏了就可疑！',
      },
      {
        seatNumber: 2,
        name: '晓彤',
        title: '产品经理',
        avatarEmoji: '🧋',
        personality: '口语生动自然，爱聊下午工位拼单凑满减、少糖多冰加小料等办公室社交',
        suspectFocus: '重点排查【点单习惯与口感甜度】：谁要是把甜品小料或纯粹苦涩说岔了，肯定是卧底！',
      },
      {
        seatNumber: 3,
        name: '浩子',
        title: '运维小哥',
        avatarEmoji: '💻',
        personality: '说话实在直白，爱聊撒在机械键盘上的清理难度、外卖送达时的保温袋温度',
        suspectFocus: '重点排查【液体物理特征与桌面清理】：谁说的杯装密封性或打翻后果反常，就抓TA！',
      },
      {
        seatNumber: 4,
        name: '琳达',
        title: 'HR小姐姐',
        avatarEmoji: '🍰',
        personality: '随和亲切，喜欢结合迎新下午茶、茶水间冲泡设备或包装颜值切入',
        suspectFocus: '重点排查【茶水间与购买场景】：谁说的获得渠道脱离办公室实际，就重点怀疑！',
      },
    ],
  },
  {
    theme: '江湖客栈酒肆',
    wordPair: ['女儿红', '杜康酒'],
    commonTraits: '都是古代酒肆客栈里盛在坛子里的佳酿，大口喝酒大块吃肉豪迈常备',
    differenceTraits: '女儿红是江南黄酒陈酿泥封出嫁开坛温润；杜康酒是中原高粱浓烈白酒消愁辛辣',
    npcs: [
      {
        seatNumber: 1,
        name: '白掌柜',
        title: '精明账房',
        avatarEmoji: '🧮',
        personality: '说话斯文接地气，擅长从酒坛泥封、进货价钱、酒具瓷器切入',
        suspectFocus: '重点排查【容器质地与存货常识】：谁把盛装器皿或买卖规矩说得荒唐就投TA！',
      },
      {
        seatNumber: 2,
        name: '燕捕快',
        title: '巡街公差',
        avatarEmoji: '🗡️',
        personality: '豪爽大白话，爱聊巡街歇脚、几碗下肚微醺还是烈火烧喉的直观身体感受',
        suspectFocus: '重点排查【入口辛辣与酒劲大小】：谁对酒劲和入口感觉描述有明显反差就抓TA！',
      },
      {
        seatNumber: 3,
        name: '莫大厨',
        title: '后厨掌勺',
        avatarEmoji: '🍲',
        personality: '朴实沉稳，爱聊配什么下酒菜（牛肉花生还是清蒸江鲜）、温酒还是凉饮',
        suspectFocus: '重点排查【温热习俗与配菜常识】：谁把佐菜搭配或饮用温度说乱了就极度可疑！',
      },
      {
        seatNumber: 4,
        name: '郭小妹',
        title: '活泼跑堂',
        avatarEmoji: '🍶',
        personality: '口语俏皮自然，爱聊端上来时闻到的香气是甜香温和还是刺鼻浓烈',
        suspectFocus: '重点排查【气味芬芳与后劲体验】：谁说的气味特点与全场南辕北辙，就定是卧底！',
      },
    ],
  },
  {
    theme: '健身房体测日',
    wordPair: ['蛋白粉', '燕麦奶'],
    commonTraits: '都是健身达人摇摇杯里冲调的健康饮品，运动前后补充能量',
    differenceTraits: '蛋白粉是干粉加水摇匀增肌专用水剂；燕麦奶是植物基谷物液体偏香浓控脂',
    npcs: [
      {
        seatNumber: 1,
        name: 'Leo教练',
        title: '私教主管',
        avatarEmoji: '🏋️‍♂️',
        personality: '说话充满干劲大白话，习惯从蛋白质含量、吸收速度和练后黄金窗口期切入',
        suspectFocus: '重点排查【增肌营养与冲泡常识】：谁把水温要求或冲调状态说得离谱就投TA！',
      },
      {
        seatNumber: 2,
        name: '大伟',
        title: '撸铁新人',
        avatarEmoji: '🥤',
        personality: '大白话接地气，爱吐槽摇摇杯没摇匀的结块黏腻、杯子没洗发臭的惨痛经历',
        suspectFocus: '重点排查【杯中结块与气味残留】：谁要是连摇摇杯和清洗细节都没概念，八成是卧底！',
      },
      {
        seatNumber: 3,
        name: '苏医生',
        title: '运动康复师',
        avatarEmoji: '🩺',
        personality: '沉稳平实，喜欢从乳糖不耐受、肠胃消化吸收或体检指标切入',
        suspectFocus: '重点排查【身体耐受与消化常理】：谁说的饮用后肠胃反应违反生理常识就重点排查！',
      },
      {
        seatNumber: 4,
        name: '子晴',
        title: '普拉提女孩',
        avatarEmoji: '🧘‍♀️',
        personality: '口语轻快随和，爱聊口感顺滑度、配咖啡好不好喝以及随身携带的便利性',
        suspectFocus: '重点排查【口感顺滑度与搭配喝法】：谁把口感或日常搭配讲得反常怪异，就投TA！',
      },
    ],
  },
  {
    theme: '早市烟火气',
    wordPair: ['油条', '炸糕'],
    commonTraits: '都是清晨早餐摊大油锅里现炸出来的金色面点，金黄酥脆趁热吃',
    differenceTraits: '油条是长条状发面蓬松咸香配豆浆；炸糕是圆扁状带馅料软糯甜口',
    npcs: [
      {
        seatNumber: 1,
        name: '刘师傅',
        title: '早点炸锅师傅',
        avatarEmoji: '🥢',
        personality: '说话质朴大白话，习惯从油锅油温、长筷子翻滚动作和沥油网架切入',
        suspectFocus: '重点排查【油锅翻炸与形状手艺】：谁把制作手法或出锅形态说外行了就抓TA！',
      },
      {
        seatNumber: 2,
        name: '小王',
        title: '赶早班社畜',
        avatarEmoji: '🏃',
        personality: '大白话直率，爱聊塑料袋装走在地铁口咬一口的酥脆掉渣或烫嘴流心',
        suspectFocus: '重点排查【吃时的口感层次与馅料】：谁要是把有没有馅、是咸是甜说反了，直接投！',
      },
      {
        seatNumber: 3,
        name: '赵大爷',
        title: '遛鸟老街坊',
        avatarEmoji: '🍵',
        personality: '慢条斯理大白话，擅长结合配一碗热豆浆或豆腐脑的咸甜搭配老规矩',
        suspectFocus: '重点排查【老吃法与搭配汤水】：谁把传统早点搭配说得违背老北京或北方习惯就可疑！',
      },
      {
        seatNumber: 4,
        name: '张阿姨',
        title: '晨练买菜阿姨',
        avatarEmoji: '👵',
        personality: '热情随和，喜欢聊买两根回家放冷了变软、或者空气炸锅复热的过日子细节',
        suspectFocus: '重点排查【放冷后的物理形态变化】：谁对冷掉后的口感和复热常识描述不符就盯住TA！',
      },
    ],
  },
  {
    theme: '怀旧童年课间',
    wordPair: ['四驱车', '悠悠球'],
    commonTraits: '都是当年学校门口小卖部最火爆的竞速玩具，课间走廊围满人',
    differenceTraits: '四驱车装电池马达在跑道上跑；悠悠球靠棉绳缠绕手指甩出耍花样',
    npcs: [
      {
        seatNumber: 1,
        name: '胖虎',
        title: '小卖部常客',
        avatarEmoji: '🏎️',
        personality: '大白话咋咋呼呼，习惯从零花钱价格、零件改装包、润滑油味道切入',
        suspectFocus: '重点排查【零件配件与购买门槛】：谁把机械零件或动力来源说错了就重点投TA！',
      },
      {
        seatNumber: 2,
        name: '班长小明',
        title: '手工课代表',
        avatarEmoji: '🪀',
        personality: '说话认真平实，爱聊手部发力动作（甩出去睡眠旋转还是双手持握装电池）',
        suspectFocus: '重点排查【上手操作动作与物理动力】：谁把玩耍时的动作姿势说反了就抓TA！',
      },
      {
        seatNumber: 3,
        name: '阿正',
        title: '走廊围观王',
        avatarEmoji: '🧢',
        personality: '直率活泼，爱聊在水泥地面还是专门跑道上玩、绳子打结或撞墙飞出零件的尴尬瞬间',
        suspectFocus: '重点排查【场地要求与事故状况】：谁说的失误翻车场景不符合常识就可疑！',
      },
      {
        seatNumber: 4,
        name: '小丽',
        title: '文娱委员',
        avatarEmoji: '👧',
        personality: '随和自然，喜欢聊动画片主题曲（四驱兄弟 vs 火力少年王）、荧光贴纸与收纳盒',
        suspectFocus: '重点排查【随身携带与外观包装】：谁对那个年代的外观特征完全没常识就投TA！',
      },
    ],
  },
];

/**
 * 按照圆桌顺时针顺序计算发言顺位。
 * 起始位在整局游戏中固定；若起始玩家被淘汰，则顺时针顺延至下一位存活玩家。
 * @param aliveSeats 存活玩家的座位号数组（如 [1, 2, 3, 4, 5] 或 [1, 2, 4, 5]）
 * @param anchorSeat 整局游戏的起始发言锚点座位（第1轮开局随机选定，整局保持不变）
 * @returns 按照顺时针发言顺位排列的座位号数组（如 [4, 5, 1, 2, 3]）
 */
export function getClockwiseSpeakingOrder(
  aliveSeats: number[],
  anchorSeat?: number
): number[] {
  if (aliveSeats.length === 0) return [];
  const sorted = [...aliveSeats].sort((a, b) => a - b);
  if (anchorSeat === undefined) {
    const randomStart = sorted[Math.floor(Math.random() * sorted.length)];
    const startIdx = sorted.indexOf(randomStart);
    return [...sorted.slice(startIdx), ...sorted.slice(0, startIdx)];
  }

  // 若 anchorSeat 仍存活，则整局每轮均以其为首发（保持固定不变）
  if (sorted.includes(anchorSeat)) {
    const startIdx = sorted.indexOf(anchorSeat);
    return [...sorted.slice(startIdx), ...sorted.slice(0, startIdx)];
  }

  // 若首发者不幸被淘汰，顺时针寻找紧随其后的下一位存活者顺延接替
  const nextClockwise = sorted.find(s => s > anchorSeat) ?? sorted[0];
  const startIdx = sorted.indexOf(nextClockwise);
  return [...sorted.slice(startIdx), ...sorted.slice(0, startIdx)];
}

export const generateRandomSpeakingOrder = getClockwiseSpeakingOrder;

export function initUndercoverGame(
  customPair?: [string, string],
  customAiConfigs?: AiSeatConfig[],
  theme?: string,
  forcedStartSeat?: number
): UndercoverState {
  const pair = customPair || WORD_PAIRS[Math.floor(Math.random() * WORD_PAIRS.length)];
  const isSwapped = Math.random() < 0.5;
  const civilianWord = isSwapped ? pair[1] : pair[0];
  const undercoverWord = isSwapped ? pair[0] : pair[1];

  // Randomly assign 1 undercover among seats 1..5
  const undercoverSeat = Math.floor(Math.random() * 5) + 1;

  const aiConfigs = customAiConfigs && customAiConfigs.length === 4
    ? customAiConfigs
    : AI_SEATS_CONFIG;

  const c1 = aiConfigs.find(c => c.seatNumber === 1) || aiConfigs[0];
  const c2 = aiConfigs.find(c => c.seatNumber === 2) || aiConfigs[1];
  const c3 = aiConfigs.find(c => c.seatNumber === 3) || aiConfigs[2];
  const c4 = aiConfigs.find(c => c.seatNumber === 4) || aiConfigs[3];

  const players: SeatPlayer[] = [
    {
      ...c1,
      seatNumber: 1,
      isAI: true,
      role: undercoverSeat === 1 ? 'undercover' : 'civilian',
      word: undercoverSeat === 1 ? undercoverWord : civilianWord,
      isEliminated: false,
      votesReceived: 0,
    },
    {
      ...c2,
      seatNumber: 2,
      isAI: true,
      role: undercoverSeat === 2 ? 'undercover' : 'civilian',
      word: undercoverSeat === 2 ? undercoverWord : civilianWord,
      isEliminated: false,
      votesReceived: 0,
    },
    {
      ...c3,
      seatNumber: 3,
      isAI: true,
      role: undercoverSeat === 3 ? 'undercover' : 'civilian',
      word: undercoverSeat === 3 ? undercoverWord : civilianWord,
      isEliminated: false,
      votesReceived: 0,
    },
    {
      ...c4,
      seatNumber: 4,
      isAI: true,
      role: undercoverSeat === 4 ? 'undercover' : 'civilian',
      word: undercoverSeat === 4 ? undercoverWord : civilianWord,
      isEliminated: false,
      votesReceived: 0,
    },
    {
      seatNumber: 5,
      name: '阿华',
      title: '神探当事人',
      avatarEmoji: '🕵️',
      isAI: false,
      role: undercoverSeat === 5 ? 'undercover' : 'civilian',
      word: undercoverSeat === 5 ? undercoverWord : civilianWord,
      isEliminated: false,
      votesReceived: 0,
      personality: '足智多谋的推理核心',
    },
  ];

  const aliveSeats = players.map(p => p.seatNumber);
  const startSeat = (forcedStartSeat !== undefined && aliveSeats.includes(forcedStartSeat))
    ? forcedStartSeat
    : aliveSeats[Math.floor(Math.random() * aliveSeats.length)];
  const speakingOrder = getClockwiseSpeakingOrder(aliveSeats, startSeat);

  return {
    round: 1,
    wordPair: pair,
    theme,
    players,
    currentSpeakerIndex: 0,
    firstSpeakerSeat: startSeat,
    speakingOrder,
    speeches: [],
    phase: 'ready',
    revealedRole: false,
    voteHistory: [],
  };
}

export function initUndercoverGameFromScript(script: UndercoverScript): UndercoverState {
  return initUndercoverGame(script.wordPair, script.npcs, script.theme);
}

export function buildScriptPrompt(themeIdea?: string): { systemPrompt: string; prompt: string } {
  const systemPrompt = `你是一名资深桌游编剧与出题导师，专为5人桌游《谁是卧底》生成高水准剧本与AI角色。
你的任务是输出一个严格符合规范的纯 JSON 剧本对象，包含：
1. 一对极具生活迷惑性、平衡对等的【词对】；
2. 同桌 4 位性格职业鲜明、说话纯正大白话的【同桌玩家NPC预设】（对应 1、2、3、4 号座位，5号固定为真人玩家阿华）。

【词对必须严格遵循的四大铁律】：
1. 【属于同一具体日常大类】：例如都是便利店带汤小吃、都是工位提神饮品、都是古代酒肆佳酿、都是北方早餐面点。必须有大量重叠的生活常识。
2. 【绝对严禁同义词/近义词】：严禁出现“土豆与马铃薯”、“番茄与西红柿”、“自行车与单车”等完全同质的事物（会导致游戏死局）！
3. 【绝对严禁差异过大】：严禁“大象与飞机”、“香蕉与笔记本”等毫无交集的事物（会导致卧底瞬间暴露）。
4. 【概念必须对称】：严禁大类与小类混淆（如“水果与苹果”不对称，应为“苹果与梨”）。

【4 位同桌 NPC 角色规范（座位 1、2、3、4）】：
- 4 位角色紧扣主题场景，身份职业各不相同，说话风格必须是普通人真实大白话，严禁 AI 腔或诗意中二怪词！
- 为每位 NPC 分配独特的【suspectFocus（排查侧重）】，指示 TA 在投票指控时从何种常识维度重点核实嫌疑人。

【输出格式铁律】：
必须只输出合法且不带注释的纯 JSON 对象，格式如下：
{
  "theme": "主题名称（简短4-8字，如'深夜便利店'或'大厂加班夜'）",
  "wordPair": ["平民词", "卧底词"],
  "commonTraits": "两者的大量共同经验（10-20字）",
  "differenceTraits": "两者的客观区别点（10-20字）",
  "npcs": [
    {
      "seatNumber": 1,
      "name": "角色姓名（2-3字）",
      "title": "身份标签（4-6字）",
      "avatarEmoji": "单个Emoji",
      "personality": "日常性格与大白话切入习惯（20-40字，说明TA常从什么视角观察）",
      "suspectFocus": "重点排查【某生活常识】：谁把某常识说得反常离谱就重点怀疑（25-45字）"
    },
    {
      "seatNumber": 2,
      "name": "角色姓名",
      "title": "身份标签",
      "avatarEmoji": "单个Emoji",
      "personality": "日常性格与切入习惯",
      "suspectFocus": "重点排查..."
    },
    {
      "seatNumber": 3,
      "name": "角色姓名",
      "title": "身份标签",
      "avatarEmoji": "单个Emoji",
      "personality": "日常性格与切入习惯",
      "suspectFocus": "重点排查..."
    },
    {
      "seatNumber": 4,
      "name": "角色姓名",
      "title": "身份标签",
      "avatarEmoji": "单个Emoji",
      "personality": "日常性格与切入习惯",
      "suspectFocus": "重点排查..."
    }
  ]
}`;

  const creativeAngles = [
    '食材、配料、做法与口感滋味',
    '随身器物、工具材质与外观手感',
    '市井生活、行当身份与日常往来',
    '环境陈设、时令季节与特殊规矩',
    '日常消耗、储藏保鲜与购买习惯',
  ];
  const angleHint = creativeAngles[Math.floor(Math.random() * creativeAngles.length)];

  const prompt = themeIdea && themeIdea.trim()
    ? `请围绕主题【${themeIdea.trim()}】，严格按照上述规范生成一组高平衡度的《谁是卧底》词对和 4 位同桌 NPC 角色 JSON。
【多样性要求】：请发挥创意，构思新颖、非套路化的词对与个性鲜明的 NPC（可重点参考切入视角：${angleHint}，角色姓名与身份切忌模式化），直接输出纯 JSON。`
    : `请自由构思一个接地气、生动有趣的日常生活或趣味情景主题，严格按照上述规范生成一组高平衡度的《谁是卧底》词对和 4 位同桌 NPC 角色 JSON（可重点参考切入视角：${angleHint}），直接输出纯 JSON。`;

  return { systemPrompt, prompt };
}

export function parseScriptJson(text: string): UndercoverScript | null {
  try {
    const clean = text
      .replace(/<\|channel>thought[\s\S]*?<channel\|>/gi, '')
      .replace(/<thought>[\s\S]*?<\/thought>/gi, '')
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .trim();

    const startIdx = clean.indexOf('{');
    const endIdx = clean.lastIndexOf('}');
    if (startIdx === -1 || endIdx <= startIdx) return null;

    const jsonStr = clean.slice(startIdx, endIdx + 1);
    const data = JSON.parse(jsonStr);

    if (!data.theme || !Array.isArray(data.wordPair) || data.wordPair.length !== 2) {
      return null;
    }
    const w0 = String(data.wordPair[0] || '').trim();
    const w1 = String(data.wordPair[1] || '').trim();
    if (!w0 || !w1 || w0 === w1) return null;

    if (!Array.isArray(data.npcs) || data.npcs.length < 4) {
      return null;
    }

    const targetSeats = [1, 2, 3, 4];
    const seatMap = new Map<number, any>();
    for (const npc of data.npcs) {
      if (typeof npc.seatNumber === 'number') {
        seatMap.set(npc.seatNumber, npc);
      }
    }

    const validatedNpcs: AiSeatConfig[] = [];
    for (let i = 0; i < 4; i++) {
      const seat = targetSeats[i];
      const rawNpc = seatMap.get(seat) || data.npcs[i];
      validatedNpcs.push({
        seatNumber: seat,
        name: String(rawNpc?.name || `选手${seat}`).slice(0, 10).trim(),
        title: String(rawNpc?.title || '神秘玩家').slice(0, 12).trim(),
        avatarEmoji: String(rawNpc?.avatarEmoji || '🧐').slice(0, 4).trim(),
        personality: String(rawNpc?.personality || '说话平实自然，从生活常识切入').slice(0, 120).trim(),
        suspectFocus: rawNpc?.suspectFocus ? String(rawNpc.suspectFocus).slice(0, 120).trim() : undefined,
      });
    }

    return {
      theme: String(data.theme).trim().slice(0, 24),
      wordPair: [w0, w1],
      commonTraits: data.commonTraits ? String(data.commonTraits).slice(0, 100) : undefined,
      differenceTraits: data.differenceTraits ? String(data.differenceTraits).slice(0, 100) : undefined,
      npcs: validatedNpcs,
    };
  } catch (err) {
    return null;
  }
}

export async function generateUndercoverScript(
  chatFn: (args: {
    systemPrompt: string;
    prompt: string;
    maxTokens?: number;
    temperature?: number;
    enableThinking?: boolean;
    message?: string;
    seed?: number;
  }) => Promise<{ output: string; requestId?: string }>,
  themeIdea?: string,
  onParsed?: (script: UndercoverScript, requestId?: string) => void
): Promise<UndercoverScript> {
  const { systemPrompt, prompt } = buildScriptPrompt(themeIdea);

  let timerId: any = undefined;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timerId = setTimeout(() => reject(new Error('AI 生成剧本超时（60秒）')), 60000);
    });

    const callPromise = chatFn({
      systemPrompt,
      prompt,
      maxTokens: 1024,
      temperature: 0.85,
      enableThinking: false, // For fast and direct JSON generation
      seed: Math.floor(Math.random() * 2147483647),
      message: 'AI 导演正在构思主题词对与捏造同桌 NPC…',
    });

    const res = await Promise.race([callPromise, timeoutPromise]);
    const parsed = parseScriptJson(res.output);
    if (parsed) {
      if (onParsed) {
        onParsed(parsed, res.requestId);
      }
      return parsed;
    }
    console.warn('[Undercover] Failed to parse generated script JSON, falling back to preset script. Raw output:', res.output);
  } catch (err) {
    console.error('[Undercover] Error generating undercover script:', err);
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  }

  // Graceful fallback to a random preset script
  return PRESET_SCRIPTS[Math.floor(Math.random() * PRESET_SCRIPTS.length)];
}

// 围绕当前已有场景主题与NPC同桌，仅让 AI 重新构思高平衡度新词对谜题
export async function generatePuzzleForTheme(
  chatFn: (args: {
    systemPrompt: string;
    prompt: string;
    maxTokens?: number;
    temperature?: number;
    enableThinking?: boolean;
    message?: string;
    seed?: number;
  }) => Promise<{ output: string; requestId?: string }>,
  currentTheme: string = '日常生活',
  excludeWordPairs: [string, string][] = [],
  npcNames: string[] = []
): Promise<{ wordPair: [string, string]; commonTraits?: string; differenceTraits?: string }> {
  const excludeText = excludeWordPairs.length
    ? `\n【严禁重复此前出过的词对】：此前该场景已出过的词包括：${excludeWordPairs.map(p => `【${p[0]} vs ${p[1]}】`).join('、')}，必须构思完全不同的一对新事物！`
    : '';
  const npcText = npcNames.length ? `，同桌玩家包括：${npcNames.join('、')}` : '';

  const systemPrompt = `你是一名资深桌游出题专家，专为5人桌游《谁是卧底》生成高水平词对谜题。
当前游戏场景主题是【${currentTheme}】${npcText}。
你的任务是在该特定场景背景下，构思一对极具生活迷惑性、平衡对等的全新【词对】。

【词对必须严格遵循的四大铁律】：
1. 【必须紧扣当前主题场景【${currentTheme}】】：词对必须是该场景下极其常见、大家都有生活经验的事物。
2. 【绝对严禁同义词/近义词】：严禁出现完全同质的事物（如“土豆与马铃薯”）。
3. 【绝对严禁差异过大】：严禁毫无交集的事物（如“大象与飞机”）。
4. 【概念必须对称】：大类与小类对称。${excludeText}

【输出格式铁律】：
必须只输出合法纯 JSON 对象，格式如下：
{
  "wordPair": ["平民词", "卧底词"],
  "commonTraits": "两者的大量共同经验（10-20字）",
  "differenceTraits": "两者的客观区别点（10-20字）"
}`;

  const prompt = `请围绕当前场景【${currentTheme}】，构思一组完全不同于以往的高平衡度全新词对，直接输出纯 JSON：
{"wordPair": ["平民词", "卧底词"], "commonTraits": "共同点", "differenceTraits": "区别点"}`;

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('AI 生成谜题超时（45秒）')), 45000);
    });

    const callPromise = chatFn({
      systemPrompt,
      prompt,
      maxTokens: 512,
      temperature: 0.9,
      enableThinking: false,
      seed: Math.floor(Math.random() * 2147483647),
      message: `AI 导演正在为【${currentTheme}】构思新谜题词对…`,
    });

    const res = await Promise.race([callPromise, timeoutPromise]);
    const clean = res.output
      .replace(/<\|channel>thought[\s\S]*?<channel\|>/gi, '')
      .replace(/<thought>[\s\S]*?<\/thought>/gi, '')
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .trim();

    const startIdx = clean.indexOf('{');
    const endIdx = clean.lastIndexOf('}');
    if (startIdx !== -1 && endIdx > startIdx) {
      const data = JSON.parse(clean.slice(startIdx, endIdx + 1));
      if (Array.isArray(data.wordPair) && data.wordPair.length === 2) {
        const w0 = String(data.wordPair[0]).trim();
        const w1 = String(data.wordPair[1]).trim();
        if (w0 && w1 && w0 !== w1) {
          return {
            wordPair: [w0, w1],
            commonTraits: data.commonTraits ? String(data.commonTraits).slice(0, 100) : undefined,
            differenceTraits: data.differenceTraits ? String(data.differenceTraits).slice(0, 100) : undefined,
          };
        }
      }
    }
  } catch (err) {
    console.error('[Undercover] Error generating puzzle for theme:', err);
  }

  // Graceful fallback to a random word pair
  const fallback = WORD_PAIRS[Math.floor(Math.random() * WORD_PAIRS.length)];
  return { wordPair: fallback };
}

// 在保留同桌 NPC 角色人设（性格、Emoji、座位、排查侧重）与场景主题的前提下，用新词对重置并启动新局
export function startNewGameWithSameTheme(
  currentState: UndercoverState,
  newWordPair: [string, string]
): UndercoverState {
  const isSwapped = Math.random() < 0.5;
  const civilianWord = isSwapped ? newWordPair[1] : newWordPair[0];
  const undercoverWord = isSwapped ? newWordPair[0] : newWordPair[1];

  // 重新随机抽取 1 个卧底座位（1..5）
  const undercoverSeat = Math.floor(Math.random() * 5) + 1;

  // 保留所有玩家的原有人设与配置（名字、性格、Emoji、排查侧重 suspectFocus 全部原封不动保留！）
  const players: SeatPlayer[] = currentState.players.map(p => ({
    ...p,
    role: p.seatNumber === undercoverSeat ? 'undercover' : 'civilian',
    word: p.seatNumber === undercoverSeat ? undercoverWord : civilianWord,
    isEliminated: false,
    votesReceived: 0,
  }));

  const aliveSeats = players.map(p => p.seatNumber);
  const startSeat = aliveSeats[Math.floor(Math.random() * aliveSeats.length)];
  const speakingOrder = getClockwiseSpeakingOrder(aliveSeats, startSeat);

  return {
    round: 1,
    wordPair: newWordPair,
    theme: currentState.theme,
    players,
    currentSpeakerIndex: 0,
    firstSpeakerSeat: startSeat,
    speakingOrder,
    speeches: [],
    phase: 'ready',
    revealedRole: false,
    voteHistory: [],
  };
}

// Format complete game history into human-readable prompt
export function formatGameHistoryPrompt(state: UndercoverState): string {
  if (!state.speeches.length && (!state.voteHistory || !state.voteHistory.length)) {
    return '【对局进度】：目前是第 1 轮初始阶段，场上暂无任何历史发言。';
  }

  const lines: string[] = [];
  const maxRound = state.round;

  for (let r = 1; r < maxRound; r++) {
    const roundSpeeches = state.speeches.filter(s => (s.round ?? 1) === r);
    if (roundSpeeches.length) {
      lines.push(`【第 ${r} 轮全场发言】：`);
      for (const s of roundSpeeches) {
        lines.push(`  - ${s.speakerName}（${s.seatNumber}号位）：“${s.text}”`);
      }
    }
    const voteRecord = state.voteHistory?.find(v => v.round === r);
    if (voteRecord) {
      lines.push(`【第 ${r} 轮投票指控与出局】：`);
      for (const v of voteRecord.votes) {
        lines.push(`  - ${v.voterName} 投给了 ${v.targetName}（理由：“${v.reason}”）`);
      }
      lines.push(`  ➔ 结果：【${voteRecord.eliminatedName}】得票最高被淘汰，揭晓身份为：【${voteRecord.eliminatedRole === 'undercover' ? '卧底' : '平民'}】！`);
    }
  }

  const currentRoundSpeeches = state.speeches.filter(s => (s.round ?? 1) === maxRound);
  if (currentRoundSpeeches.length) {
    lines.push(`【当前第 ${maxRound} 轮已发言记录】：`);
    for (const s of currentRoundSpeeches) {
      lines.push(`  - ${s.speakerName}（${s.seatNumber}号位）：“${s.text}”`);
    }
  }

  return lines.join('\n');
}

export function resolveVoting(
  state: UndercoverState,
  votesInput: Record<number, number> | VoteDetail[]
): {
  nextState: UndercoverState;
  eliminatedPlayer: SeatPlayer;
  gameOver: boolean;
  winner?: 'civilians' | 'undercover';
  voteDetails: VoteDetail[];
} {
  let voteDetails: VoteDetail[] = [];

  if (Array.isArray(votesInput)) {
    voteDetails = votesInput;
  } else {
    // Legacy/compatibility map
    voteDetails = Object.entries(votesInput).map(([voterSeatStr, targetSeat]) => {
      const voterSeat = Number(voterSeatStr);
      const voter = state.players.find(p => p.seatNumber === voterSeat);
      const target = state.players.find(p => p.seatNumber === targetSeat);
      return {
        voterSeat,
        voterName: voter?.name || `${voterSeat}号`,
        targetSeat,
        targetName: target?.name || `${targetSeat}号`,
        reason: '直觉判断最可疑',
      };
    });
  }

  // Tally votes
  const voteCounts: Record<number, number> = {};
  for (const v of voteDetails) {
    voteCounts[v.targetSeat] = (voteCounts[v.targetSeat] || 0) + 1;
  }

  let highestVotes = -1;
  let eliminatedSeat = -1;

  for (const p of state.players) {
    if (p.isEliminated) continue;
    const count = voteCounts[p.seatNumber] || 0;
    if (count > highestVotes) {
      highestVotes = count;
      eliminatedSeat = p.seatNumber;
    }
  }

  const updatedPlayers = state.players.map(p => {
    if (p.seatNumber === eliminatedSeat) {
      return { ...p, isEliminated: true, votesReceived: highestVotes };
    }
    return { ...p, votesReceived: voteCounts[p.seatNumber] || 0 };
  });

  const eliminated = updatedPlayers.find(p => p.seatNumber === eliminatedSeat)!;
  const alivePlayers = updatedPlayers.filter(p => !p.isEliminated);
  const aliveUndercover = alivePlayers.find(p => p.role === 'undercover');

  let gameOver = false;
  let winner: 'civilians' | 'undercover' | undefined;

  if (!aliveUndercover) {
    // Undercover was eliminated!
    gameOver = true;
    winner = 'civilians';
  } else if (alivePlayers.length <= 2) {
    // Only 2 players remain and undercover is alive! Undercover wins!
    gameOver = true;
    winner = 'undercover';
  }

  const roundVoteRecord: RoundVoteRecord = {
    round: state.round,
    votes: voteDetails,
    eliminatedSeat: eliminated.seatNumber,
    eliminatedName: eliminated.name,
    eliminatedRole: eliminated.role,
  };

  const nextVoteHistory = [...(state.voteHistory || []), roundVoteRecord];
  const nextAliveSeats = alivePlayers.map(p => p.seatNumber);
  const nextSpeakingOrder = getClockwiseSpeakingOrder(nextAliveSeats, state.firstSpeakerSeat);

  return {
    nextState: {
      ...state,
      players: updatedPlayers,
      round: state.round + 1,
      phase: 'vote_reveal',
      currentSpeakerIndex: 0,
      firstSpeakerSeat: state.firstSpeakerSeat,
      speakingOrder: nextSpeakingOrder,
      speeches: state.speeches, // IMPORTANT: PRESERVE ALL SPEECHES! NEVER WIPE!
      winner,
      lastEliminated: eliminated,
      roundVotes: voteDetails,
      voteHistory: nextVoteHistory,
    },
    eliminatedPlayer: eliminated,
    gameOver,
    winner,
    voteDetails,
  };
}

export interface ParseThoughtOptions {
  secretWord?: string;
  wordPair?: [string, string];
  forbiddenWords?: string[];
}

// 从大模型返回结果中剥离思考链与公开发言
export function parseThoughtAndOutput(
  raw: string,
  options?: ParseThoughtOptions
): { thought?: string; output: string } {
  let thought: string | undefined;
  let output = raw.trim();

  // 1. 标准标签匹配：Gemma 4 原生信道标记、标准 <thought> 或 <think>
  const gemmaChannelMatch = raw.match(/<\|channel>thought\s*([\s\S]*?)<channel\|>/i);
  const thoughtMatch = raw.match(/<thought>([\s\S]*?)<\/thought>/i);
  const thinkMatch = raw.match(/<think>([\s\S]*?)<\/think>/i);

  if (gemmaChannelMatch) {
    thought = gemmaChannelMatch[1].trim();
    output = raw.replace(/<\|channel>thought\s*[\s\S]*?<channel\|>/gi, '').trim();
  } else if (thoughtMatch) {
    thought = thoughtMatch[1].trim();
    output = raw.replace(/<thought>[\s\S]*?<\/thought>/gi, '').trim();
  } else if (thinkMatch) {
    thought = thinkMatch[1].trim();
    output = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  } else if (raw.includes('<|channel>thought')) {
    // 未闭合 Gemma 原生信道
    const parts = raw.split(/<\|channel>thought\s*/i);
    thought = parts[1]?.trim();
    output = parts[0]?.trim() || '';
  } else if (raw.includes('<thought>')) {
    // 未闭合 <thought>
    const parts = raw.split(/<thought>/i);
    thought = parts[1]?.trim();
    output = parts[0]?.trim() || '';
  } else if (raw.includes('<think>')) {
    // 未闭合 <think>
    const parts = raw.split(/<think>/i);
    thought = parts[1]?.trim();
    output = parts[0]?.trim() || '';
  } else {
    // 2. 兼容中文括号或前缀标记：【思考】...【发言】... 或 思考：... 发言：...
    const labelMatch = raw.match(/(?:【思考(?:过程)?】|\[思考(?:过程)?\]|(?:内心)?(?:思考|独白|推演)[：:])([\s\S]*?)(?:【(?:发言|台词|结论)】|\[(?:发言|台词|结论)\]|(?:公开发言|发言|台词|结论)[：:])([\s\S]*)/i);
    if (labelMatch) {
      thought = labelMatch[1].trim();
      output = labelMatch[2].trim();
    } else {
      // 检查是否有孤立的闭合标记（例如模型直接输出了内容并以 </thought> 结尾）
      const orphanClose = raw.match(/([\s\S]*?)(?:<\/thought>|<channel\|>|<\/think>)([\s\S]*)/i);
      if (orphanClose) {
        if (orphanClose[2]?.trim()) {
          thought = orphanClose[1].trim();
          output = orphanClose[2].trim();
        } else {
          // 如果闭合标记在末尾，且前半部分包含了台词，暂置 thought
          thought = orphanClose[1].trim();
          output = '';
        }
      }
    }
  }

  // 3. 彻底清理台词中残留的所有思考标签及前缀（包含单独多出的 </thought>、<channel|> 等）
  output = output
    .replace(/<\/?(?:thought|think|channel)[^>]*>/gi, '')
    .replace(/<\|channel>[^>\n]*|<channel\|>/gi, '')
    .replace(/^(?:公开发言|发言|台词|结论)[：:]\s*/i, '')
    .replace(/\*\*/g, '')
    .trim()
    .replace(/^["“”'‘’]|["“”'‘’]$/g, '')
    .trim();

  // 4. 容错兜底：仅当 output 为空但 thought 存在时，才从 thought 中智能反向提取台词
  if (!output && thought) {
    // 构建违禁词清单（包含秘密词和词对）
    const forbidden = new Set<string>();
    if (options?.secretWord) forbidden.add(options.secretWord.toLowerCase().trim());
    if (options?.wordPair) {
      if (options.wordPair[0]) forbidden.add(options.wordPair[0].toLowerCase().trim());
      if (options.wordPair[1]) forbidden.add(options.wordPair[1].toLowerCase().trim());
    }
    if (options?.forbiddenWords) {
      for (const w of options.forbiddenWords) {
        if (w) forbidden.add(w.toLowerCase().trim());
      }
    }

    const isForbidden = (cand: string): boolean => {
      const lower = cand.toLowerCase().trim();
      // 1. 若处于对局环境（指定了秘密词），台词必须包含中文字符，杜绝提取英文自检规则（如 "no quotes" 等）
      if (options?.secretWord && !/[\u4e00-\u9fa5]/.test(cand)) return true;
      // 2. 过滤常见的思考反思词、规则标记与孤立代词片段（如 "这种品牌"、"产品" 等）
      if (/^(?:no\s+|option\s*\d|rule\s*\d|good|wait|sounds\s+like|let's|length|chars)/i.test(lower)) return true;
      if (options?.secretWord && /^(?:这种|那类|这套|这件)?(?:品牌|产品|玩意|东西|牌子|食物|物品)$/.test(lower)) return true;
      // 3. 严禁包含或等同于秘密词与词对
      for (const f of forbidden) {
        if (f && (lower === f || lower.includes(f))) return true;
      }
      return false;
    };

    // 4.1 优先反向提取 thought 末尾的意向发言标记（从后往前）
    const explicitIntentMatches = Array.from(
      thought.matchAll(/(?:最终决定|台词|公开发言|发言|最终台词|决定说|我就说|我说过|我说|可以说|尝试说|说这句|结论|一句话)[：:\s]*[“"「]?([^”"「\n]{2,80})[”"」]?/gi)
    );
    for (let i = explicitIntentMatches.length - 1; i >= 0; i--) {
      const cand = explicitIntentMatches[i][1]?.trim();
      if (cand && !isForbidden(cand)) {
        output = cand;
        break;
      }
    }

    // 4.2 优先反向扫描 thought 中出现的对话引号（“...” 或 「...」）
    if (!output) {
      const chineseQuotes: string[] = [];
      const cQuoteRegex = /(?:“([^”]{2,80})”|「([^」]{2,80})」)/g;
      let m: RegExpExecArray | null;
      while ((m = cQuoteRegex.exec(thought)) !== null) {
        const text = m[1] || m[2];
        if (text) chineseQuotes.push(text.trim());
      }
      // 优先提取 8~45 字的完整生活台词句
      for (let i = chineseQuotes.length - 1; i >= 0; i--) {
        const cand = chineseQuotes[i];
        if (cand && cand.length >= 8 && cand.length <= 45 && !isForbidden(cand)) {
          output = cand;
          break;
        }
      }
      if (!output) {
        for (let i = chineseQuotes.length - 1; i >= 0; i--) {
          const cand = chineseQuotes[i];
          if (cand && !isForbidden(cand)) {
            output = cand;
            break;
          }
        }
      }
    }

    // 4.3 若无对话引号，再反向扫描英文直引号内容（"..."）
    if (!output) {
      const asciiQuotes: string[] = [];
      const aQuoteRegex = /"([^"]{2,80})"/g;
      let m: RegExpExecArray | null;
      while ((m = aQuoteRegex.exec(thought)) !== null) {
        if (m[1]) asciiQuotes.push(m[1].trim());
      }
      // 优先从后往前提取 8~45 字的完整台词句（避开纯名词推敲片段如 "这种品牌"、"这玩意"）
      for (let i = asciiQuotes.length - 1; i >= 0; i--) {
        const cand = asciiQuotes[i];
        if (cand && cand.length >= 8 && cand.length <= 45 && !isForbidden(cand)) {
          output = cand;
          break;
        }
      }
      if (!output) {
        for (let i = asciiQuotes.length - 1; i >= 0; i--) {
          const cand = asciiQuotes[i];
          if (cand && !isForbidden(cand)) {
            output = cand;
            break;
          }
        }
      }
    }

    // 4.3 若无引号，截取 thought 倒数句子中不含秘密词的内容
    if (!output) {
      const sentences = thought
        .split(/[。\n！？!\r]/)
        .map(s => s.trim().replace(/^[*#\-\s"“”'‘’]+|[*#\-\s"“”'‘’]+$/g, ''))
        .filter(s => s.length >= 2 && s.length <= 60);
      for (let i = sentences.length - 1; i >= 0; i--) {
        if (!isForbidden(sentences[i])) {
          output = sentences[i];
          break;
        }
      }
    }

    // 4.4 最终直接取 thought 最后一句话的原声，绝不替换为任何死板预设模板
    if (!output) {
      const fallbackSentences = thought
        .split(/[。\n！？!\r]/)
        .map(s => s.trim().replace(/^[*#\-\s"“”'‘’]+|[*#\-\s"“”'‘’]+$/g, ''))
        .filter(Boolean);
      output = fallbackSentences.at(-1) || thought.slice(-40).trim();
    }

    output = output
      .replace(/<\/?(?:thought|think|channel)[^>]*>/gi, '')
      .replace(/<\|channel>[^>\n]*|<channel\|>/gi, '')
      .replace(/^(?:公开发言|发言|台词|结论)[：:]\s*/i, '')
      .replace(/\*\*/g, '')
      .trim()
      .replace(/^["“”'‘’]|["“”'‘’]$/g, '')
      .trim();
  }

  return { thought, output: output.trim() };
}

// 流式生成过程中的思考与台词动态解耦：思考阶段绝对不向公开发言气泡泄露任何文字
export function extractStreamedThoughtAndSpeech(tok: string): { thinking: string; speech: string } {
  // 匹配思考起始标记
  const openMatch = tok.match(/(?:<thought>|<\|channel>thought\s*|<think>|【思考(?:过程)?】|\[思考(?:过程)?\])/i);
  // 匹配思考闭合标记
  const closeMatch = tok.match(/(?:<\/thought>|<channel\|>|<\/think>|【(?:发言|台词|结论)】|\[(?:发言|台词|结论)\])/i);

  if (openMatch) {
    const openIdx = openMatch.index! + openMatch[0].length;
    if (closeMatch && closeMatch.index! >= openMatch.index!) {
      // 思考已闭合：提取完整思考，并从闭合后提取公开发言
      const thinking = tok.slice(openIdx, closeMatch.index).trim();
      const afterClose = tok.slice(closeMatch.index! + closeMatch[0].length);
      const speech = afterClose
        .replace(/<\/?(?:thought|think|channel)[^>]*>/gi, '')
        .replace(/<\|channel>[^>\n]*|<channel\|>/gi, '')
        .replace(/^(?:公开发言|发言|台词|结论)[：:]\s*/i, '')
        .replace(/\*\*/g, '')
        .trim();
      return { thinking, speech };
    } else {
      // 思考尚未闭合：处于思考流式推演中，公开发言保持为空字符串
      const thinking = tok.slice(openIdx).trim();
      return { thinking, speech: '' };
    }
  }

  // 若无开标签但有孤立闭合标签（如 "思考中 </thought> 正式台词"）
  if (closeMatch) {
    const thinking = tok.slice(0, closeMatch.index).trim();
    const speech = tok.slice(closeMatch.index! + closeMatch[0].length)
      .replace(/<\/?(?:thought|think|channel)[^>]*>/gi, '')
      .replace(/<\|channel>[^>\n]*|<channel\|>/gi, '')
      .replace(/^(?:公开发言|发言|台词|结论)[：:]\s*/i, '')
      .replace(/\*\*/g, '')
      .trim();
    return { thinking, speech };
  }

  // 完全没有检测到思考标记：清理潜在标签后输出
  const clean = tok
    .replace(/<\/?(?:thought|think|channel)[^>]*>/gi, '')
    .replace(/<\|channel>[^>\n]*|<channel\|>/gi, '')
    .replace(/^(?:公开发言|发言|台词|结论)[：:]\s*/i, '')
    .replace(/\*\*/g, '')
    .trim();
  return { thinking: '', speech: clean };
}
