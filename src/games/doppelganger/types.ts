export type FeatureDimension = 'job' | 'neighbor' | 'secret';

export const FEATURE_DIMENSION_LABELS: Record<FeatureDimension, string> = {
  job: '职业',
  neighbor: '邻里',
  secret: '隐秘',
};

export function formatKnownDimensions(dimensions?: FeatureDimension[]): string {
  if (!dimensions || dimensions.length === 0) return '全部';
  return dimensions.map(d => FEATURE_DIMENSION_LABELS[d] || d).join('、');
}

export type HumanStateCondition = 'normal' | 'exhausted' | 'drunk' | 'irritable' | 'fever';

export interface ResidentRecord {
  room: string;
  name: string;
  avatarEmoji: string;
  // 3个维度的情报特征 (机制一)
  job: string;          // 维度1：职业作息
  neighbor: string;     // 维度2：邻里关系
  secretDetail: string; // 维度3：私人秘密/习惯弱点
  // 隐性言行规则 (机制三)
  persona: string;      // 性格与言行禁忌，例如“极度重视礼貌，最讨厌粗口脏话和错别字”
  anomalyFlaw?: string;
  isReal: boolean;
}

export interface Visitor {
  id: string;
  roomClaimed: string;
  nameClaimed: string;
  avatarEmoji: string;
  isDoppelganger: boolean;
  trueNature: string;
  visualFlaw: string;

  // 机制一：伪人的残缺情报（随机掌握2个维度，随机缺失1个盲区）
  knownDimensions?: FeatureDimension[];
  blindspot?: FeatureDimension;
  blindspotDetail?: string;

  // 机制二：真人的动态负面状态 (假阳性干扰)
  stateCondition?: HumanStateCondition;
  stateTitle?: string;
  stateBadge?: string;
  stateDescription?: string;

  // 机制三：高级伪人的人设表现 / 真实人类的性格爆发点
  reactionToTraps: string;
  personaTestReaction?: string; // 遇到粗口/挑衅时的反应差异
}

export interface InspectorDialogue {
  id: string;
  sender: 'player' | 'visitor';
  text: string;
  isTrap?: boolean;
  isPersonaTest?: boolean;
  emotion?: 'neutral' | 'angry' | 'tired' | 'nervous' | 'polite';
  thinking?: string;
}

export interface InspectorState {
  currentVisitor: Visitor;
  visitorsQueue: Visitor[];
  visitorIndex: number;
  records: ResidentRecord[];
  questionsLeft: number;
  // 机制四：住户耐心度 (0-100)
  patience: number;
  dialogue: InspectorDialogue[];
  status: 'inspecting' | 'outcome';
  outcome?: 'admitted_human' | 'admitted_monster' | 'quarantined_human' | 'quarantined_monster';
  score: { saved: number; dead: number; wrongQuarantine: number };
}
