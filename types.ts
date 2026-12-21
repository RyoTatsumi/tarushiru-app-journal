
export enum ViewState {
  AUTH = 'AUTH',
  DASHBOARD = 'DASHBOARD',
  JOURNAL = 'JOURNAL',
  MONEY = 'MONEY',
  GOALS = 'GOALS',
  PROFILE = 'PROFILE',
  PUBLIC_PROFILE = 'PUBLIC_PROFILE',
  // v5: 大規模アップデート
  SELF_HUB = 'SELF_HUB',             // 「自分を知る」ハブ
  MY_PROFILE = 'MY_PROFILE',        // 自分の取扱説明書
  INSIGHTS = 'INSIGHTS',             // 自分についての発見
  IMPORT = 'IMPORT',                 // 過去の記録インポート
  MEMORIES = 'MEMORIES',             // 過去との再会
  CHRONICLE = 'CHRONICLE',           // 人生の年表
  EVOLUTION = 'EVOLUTION',           // 自分自身の変化
  EXPERIMENTS = 'EXPERIMENTS',       // 人生の実験
  INTEREST_MAP = 'INTEREST_MAP',     // 興味関心マップ
  LIFE_DESIGN = 'LIFE_DESIGN',       // 人生の設計
  DECISIONS = 'DECISIONS',           // 意思決定ログ
  PEOPLE = 'PEOPLE',                 // 人間関係と思い出
  YEARLY_REVIEW = 'YEARLY_REVIEW',   // 年間振り返り
}

export interface EmotionScore {
  joy: number;
  anger: number;
  sadness: number;
  anxiety: number;
  calm: number;
  excitement?: number;
  trust?: number;
  surprise?: number;
}

export interface SubEmotionScore {
  // Joy family
  fulfillment?: number;
  gratitude?: number;
  pride?: number;
  relief?: number;
  love?: number;
  contentment?: number;
  // Anticipation family
  hope?: number;
  curiosity?: number;
  determination?: number;
  // Sadness family
  loneliness?: number;
  nostalgia?: number;
  disappointment?: number;
  // Anger family
  frustration?: number;
  irritation?: number;
  envy?: number;
  // Anxiety family
  overwhelm?: number;
  confusion?: number;
  guilt?: number;
  vulnerability?: number;
  // Other
  boredom?: number;
  shame?: number;
  // Expanded (v3)
  empathy?: number;
  self_compassion?: number;
  awe?: number;
  playfulness?: number;
  serenity?: number;
  restlessness?: number;
  melancholy?: number;
  inspiration?: number;
  acceptance?: number;
  resistance?: number;
  regret?: number;
  liberation?: number;
  exhaustion?: number;
}

// Focus Tags
export type FocusTag = 'health' | 'beauty' | 'career' | 'goals' | 'values' | 'relationships' | 'finance' | 'learning' | 'mindfulness';

export interface HealthInput {
  sleepHours?: number;
  healthStatus?: 1 | 2 | 3 | 4 | 5;
  exercise?: string;
}

export interface BeautyInput {
  skinCondition?: 1 | 2 | 3 | 4 | 5;
  beautyRoutine?: string;
  concerns?: string;
}

export interface CareerInput {
  achievements?: string;
  challenges?: string;
  learnings?: string;
}

export interface GoalsInput {
  progressReflection?: string;
  nextAction?: string;
}

export interface ValuesInput {
  reflection?: string;
  alignment?: 1 | 2 | 3 | 4 | 5;
}

export interface RelationshipsInput {
  interactions?: string;
  gratitude?: string;
}

export interface FinanceInput {
  spending?: string;
  financialMood?: 1 | 2 | 3 | 4 | 5;
}

export interface LearningInput {
  topic?: string;
  source?: string;
  insight?: string;
}

export interface MindfulnessInput {
  meditation?: boolean;
  gratitudeNote?: string;
  mood?: 1 | 2 | 3 | 4 | 5;
}

export interface FocusTagData {
  selectedTags: FocusTag[];
  health?: HealthInput;
  beauty?: BeautyInput;
  career?: CareerInput;
  goals?: GoalsInput;
  values?: ValuesInput;
  relationships?: RelationshipsInput;
  finance?: FinanceInput;
  learning?: LearningInput;
  mindfulness?: MindfulnessInput;
}

export interface JournalEntry {
  id: string;
  date: string;
  content: string;
  focusTags?: FocusTagData;
  analysis?: {
    emotions: EmotionScore;
    subEmotions?: SubEmotionScore;
    themes: string[];
    actions: string[];
    coachingQuestion?: string;
    lifeReflectionQuestion?: string;
    focusInsights?: Record<string, string>;
  };
  aiComment?: string;
  bookmarked?: boolean;
}

export interface AssetRecord {
  month: string;
  values: { [category: string]: number };
}

export interface FixedCostItem {
  id: string;
  name: string;
  amount: number;
}

export interface VariableCostItem {
  id: string;
  name: string;
  amount: number;
}

export interface BudgetProfile {
  monthlyIncome: number;
  fixedCosts: FixedCostItem[];
  variableBudget: number;
  variableCosts?: VariableCostItem[];
}

export interface AssetGoal {
  targetAmount: number;
  targetDate: string;
  label: string;
}

export interface MoneyConfig {
  assetCategories: string[];
  assetGoal?: AssetGoal;
  displayInManYen?: boolean;
}

export type GoalCategory = 'being' | 'life' | 'work' | 'work_short';

export interface Goal {
  id: string;
  title: string;
  description: string;
  deadline: string;
  progress: number;
  category: GoalCategory;
}

export interface GeneticAnalysis {
  healthTips: string;
  workTips: string;
  lifeTips: string;
  determinedType: string;
}

export interface CareerEntry {
  id: string;
  company: string;
  role: string;
  period: string;
  achievements: string[];
  decisionReason?: string;
}

export interface UserProfile {
  name: string;
  email: string;
  password?: string;
  mbti: string;
  strengths: string[];
  skills: string[];
  history: string;
  resumeMarkdown?: string;
  personalityAnalysis?: string;

  careerStrengths?: string;
  interests?: string;
  values?: string;
  environment?: string;
  careerSummary?: string;

  geneticTypeRaw?: string;
  geneticAnalysis?: GeneticAnalysis;

  // Career expansion (v3)
  careerHistory?: CareerEntry[];
  keyAchievements?: string[];
  decisionStyle?: string;
  lifePhilosophy?: string;

  // AI companion persona (v4)
  aiPersona?: AIPersona;
}

export type AIPersona = 'zen' | 'analyst' | 'friend' | 'coach' | 'poet';

export const AI_PERSONA_LABELS: Record<AIPersona, string> = {
  zen: '禅僧',
  analyst: '冷静な分析官',
  friend: '優しい友人',
  coach: '熱いコーチ',
  poet: '詩的な語り手',
};

export const AI_PERSONA_PROMPTS: Record<AIPersona, string> = {
  zen: '禅僧のように、静かで本質的、短い問いを残す語り口で。説教せず、気づきの余白を残す。',
  analyst: '冷静な分析官として、データと論理で、感情を排した構造的な言葉で。',
  friend: '優しい友人として、共感と温かさを前面に、カジュアルで安心する言葉で。',
  coach: '熱いコーチとして、行動を促し、可能性を信じ、背中を押す言葉で。',
  poet: '詩的な語り手として、比喩と情景を交え、心に染みる美しい日本語で。',
};

export interface AIMemory {
  patterns: string[];
  lastQuestion: string;
  updatedAt: string;
}

export interface HealthRecord {
  date: string; // YYYY-MM-DD
  sleepHours?: number;
  steps?: number;
  heartRateAvg?: number;
  heartRateMin?: number;
  heartRateMax?: number;
  caloriesBurned?: number;
  weight?: number;
  spo2?: number;
  stressAvg?: number;
  source?: string;
}

// ====== v5: MY PROFILE (自分の取扱説明書) ======
export type ProfileCategoryKey =
  | 'values'              // 価値観
  | 'desires'             // 欲求・原動力
  | 'strengths'           // 強み・能力
  | 'interests'           // 興味・関心
  | 'thinking_patterns'   // 思考パターン
  | 'action_patterns'     // 行動パターン
  | 'energy_sources'      // エネルギーが湧く条件
  | 'energy_drains'       // エネルギーを消耗する条件
  | 'fulfillment'         // 幸福感を得やすい活動
  | 'stressors'           // ストレスを感じやすい状況
  | 'relationships'       // 大切にしている人間関係
  | 'ideal_life'          // 理想の働き方・生き方
  | 'current_theme'       // 現在の人生のテーマ
  | 'conflicts'           // 人生における葛藤
  | 'unknowns';           // まだ理解できていない自分

export const PROFILE_CATEGORY_LABELS: Record<ProfileCategoryKey, string> = {
  values: '価値観',
  desires: '欲求・原動力',
  strengths: '強み・能力',
  interests: '興味・関心',
  thinking_patterns: '思考パターン',
  action_patterns: '行動パターン',
  energy_sources: 'エネルギーが湧く条件',
  energy_drains: 'エネルギーを消耗する条件',
  fulfillment: '充実感を得やすい活動',
  stressors: 'ストレスを感じやすい状況',
  relationships: '大切にしている人間関係',
  ideal_life: '理想の働き方・生き方',
  current_theme: '現在の人生のテーマ',
  conflicts: '人生における葛藤',
  unknowns: 'まだ理解できていない自分',
};

export type ProfileItemStatus = 'ai_suggestion' | 'user_approved' | 'user_modified' | 'user_rejected';

export interface ProfileEvidence {
  entryId: string;        // JournalEntry.id
  date: string;           // entry date
  excerpt: string;        // 原文の抜粋 (120文字以内)
}

export interface ProfileItem {
  id: string;
  category: ProfileCategoryKey;
  content: string;              // AIが抽出した一文 or ユーザーが編集した一文
  originalAiContent?: string;   // AI原文（ユーザー編集した場合に残す）
  evidence: ProfileEvidence[];  // 根拠日記
  status: ProfileItemStatus;
  confidence: number;           // 0.0〜1.0 AIの確信度
  createdAt: string;
  updatedAt: string;
  updateHistory?: Array<{ date: string; content: string; reason?: string }>;
}

export interface MyProfileData {
  items: ProfileItem[];
  lastAnalyzedAt?: string;
  lastAnalyzedEntryCount?: number;
}

// ====== v5: INSIGHTS (自分についての発見) ======
export type InsightStatus = 'new' | 'checking' | 'approved' | 'rejected';

export interface Insight {
  id: string;
  content: string;              // 発見の一文
  rationale: string;            // なぜそう言えるのか
  evidence: ProfileEvidence[];
  period: { from: string; to: string };  // 分析対象期間
  status: InsightStatus;
  createdAt: string;
  updatedAt: string;
}

// ====== v5: IMPORT (過去の記録) ======
export type ImportSourceType = 'txt' | 'markdown' | 'json' | 'csv' | 'chatgpt' | 'claude' | 'tarushiru_backup';

export interface ImportBatch {
  id: string;
  importedAt: string;
  sourceType: ImportSourceType;
  fileName: string;
  entryIds: string[];          // 取り込まれた JournalEntry.id のリスト
  rawStats: {
    totalEntries: number;
    dateRange?: { from: string; to: string };
  };
}

// ====== v5: MEMORIES / CHRONICLE ======
export type ChronicleKind = 'turning_point' | 'career' | 'challenge' | 'encounter' | 'parting' | 'travel' | 'achievement' | 'value_shift' | 'experience';

export interface ChronicleEvent {
  id: string;
  date: string;                 // YYYY-MM-DD
  kind: ChronicleKind;
  title: string;
  description?: string;
  entryIds?: string[];          // 関連日記
  userAdded: boolean;           // ユーザーが手動追加したか
  chapter?: string;              // 章名（オプション）
}

export interface MemorySettings {
  hiddenThemes?: string[];      // 表示したくないテーマ
  hiddenDateRanges?: Array<{ from: string; to: string }>;
}

// ====== v5: EXPERIMENTS (人生の実験) ======
export type ExperimentStatus = 'draft' | 'running' | 'completed' | 'cancelled';

export interface Experiment {
  id: string;
  name: string;
  purpose: string;              // 何のために
  hypothesis: string;           // 仮説
  startDate: string;
  endDate?: string;
  actions: string[];            // 行動
  metrics: string[];            // 観察する指標
  status: ExperimentStatus;
  entryIds?: string[];          // 関連日記
  outcome?: string;             // 結果
  beforeAfter?: { before: string; after: string };
  aiReflection?: string;
  nextExperiments?: string[];
  createdAt: string;
  updatedAt: string;
}

// ====== v5: INTEREST MAP (興味関心) ======
export interface InterestNode {
  id: string;
  name: string;
  firstMentioned: string;       // 初出日
  lastMentioned: string;
  mentionCount: number;
  relatedEntryIds: string[];
  status: 'active' | 'dormant' | 'past';  // 継続中 / 休眠 / 過去
  category?: string;
  userNote?: string;
}

export interface InterestMapData {
  nodes: InterestNode[];
  connections?: Array<{ fromId: string; toId: string; reason: string }>;
  futureThemes?: string[];      // これから探究したいテーマ（ユーザー追記）
  lastGeneratedAt?: string;
}

// ====== v5: LIFE DESIGN (人生の設計) ======
export type LifeDesignTheme = 'work' | 'health' | 'relationships' | 'learning' | 'finance' | 'experience' | 'contribution' | 'other';

export interface LifeDesignItem {
  id: string;
  theme: LifeDesignTheme;
  content: string;              // やりたいこと / 経験したいこと
  why?: string;                 // なぜ
  targetDate?: string;          // 目安
  status: 'imagined' | 'planning' | 'in_progress' | 'achieved' | 'released';
  createdAt: string;
  updatedAt: string;
  changeHistory?: Array<{ date: string; content: string; reason?: string }>;
}

// ====== v5: DECISIONS (意思決定ログ) ======
export interface Decision {
  id: string;
  date: string;                 // 意思決定した日
  situation: string;            // 当時の状況
  options: string[];            // 選択肢
  chosen: string;               // 選んだもの
  reason: string;               // 判断理由
  expectedOutcome: string;      // 期待結果
  actualOutcome?: string;       // 実際の結果
  reflection?: string;          // 振り返り
  lesson?: string;              // 学び
  reviewReminderAt?: string;    // いつ振り返るか
  createdAt: string;
  updatedAt: string;
}

// ====== v5: PEOPLE (人間関係) ======
export interface PersonProfile {
  id: string;
  name: string;
  relationship?: string;        // 関係性
  firstMetDate?: string;
  description?: string;
  entryIds: string[];           // 関連日記
  gratitudes?: string[];        // 感謝していること
  lessonsLearned?: string[];    // その人から学んだこと
  sharedMemories?: string[];
  relationshipChanges?: Array<{ date: string; note: string }>;
  createdAt: string;
  updatedAt: string;
}

// ====== v5: API Cost Tracking ======
export interface ApiCostEntry {
  date: string;                 // YYYY-MM-DD
  endpoint: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
}

export interface ApiCostData {
  entries: ApiCostEntry[];
  lastReset?: string;
}

// ====== v5: AppData 拡張 ======
export interface AppData {
  user: UserProfile | null;
  journal: JournalEntry[];
  goals: Goal[];
  assets: AssetRecord[];
  moneyConfig: MoneyConfig;
  budgetProfile: BudgetProfile;
  aiMemory?: AIMemory;
  healthRecords?: HealthRecord[];

  // v5
  myProfile?: MyProfileData;
  insights?: Insight[];
  importBatches?: ImportBatch[];
  chronicle?: ChronicleEvent[];
  memorySettings?: MemorySettings;
  experiments?: Experiment[];
  interestMap?: InterestMapData;
  lifeDesign?: LifeDesignItem[];
  decisions?: Decision[];
  people?: PersonProfile[];
  apiCost?: ApiCostData;

  dataVersion?: number;         // マイグレーション用
}
