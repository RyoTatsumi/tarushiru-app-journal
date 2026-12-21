// 安全なストレージアクセスとデータマイグレーション
// 現状は localStorage を使い続けるが、スキーマ変更時の安全なマージを担う。
// 容量超過時のフォールバックやバックアップも提供。

import { AppData } from '@/types';

const STORAGE_KEY = 'tarushiru_data';
const CURRENT_DATA_VERSION = 5;

export const INITIAL_APP_DATA: AppData = {
  user: null,
  journal: [],
  goals: [],
  assets: [],
  moneyConfig: {
    assetCategories: ['現金・預金', '株式・投信', '暗号資産'],
  },
  budgetProfile: {
    monthlyIncome: 0,
    fixedCosts: [],
    variableBudget: 0,
  },
  myProfile: { items: [] },
  insights: [],
  importBatches: [],
  chronicle: [],
  memorySettings: {},
  experiments: [],
  interestMap: { nodes: [] },
  lifeDesign: [],
  decisions: [],
  people: [],
  apiCost: { entries: [] },
  dataVersion: CURRENT_DATA_VERSION,
};

// v4以前のデータを v5 の形に揃える（破壊しない）
export function migrate(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object') return { ...INITIAL_APP_DATA };
  const data = raw as Partial<AppData>;

  const merged: AppData = {
    ...INITIAL_APP_DATA,
    ...data,
    myProfile: data.myProfile || { items: [] },
    insights: data.insights || [],
    importBatches: data.importBatches || [],
    chronicle: data.chronicle || [],
    memorySettings: data.memorySettings || {},
    experiments: data.experiments || [],
    interestMap: data.interestMap || { nodes: [] },
    lifeDesign: data.lifeDesign || [],
    decisions: data.decisions || [],
    people: data.people || [],
    apiCost: data.apiCost || { entries: [] },
    dataVersion: CURRENT_DATA_VERSION,
  };

  if (merged.user) {
    merged.user.strengths = Array.isArray(merged.user.strengths) ? merged.user.strengths : [];
    merged.user.careerStrengths = merged.user.careerStrengths || '';
    merged.user.interests = merged.user.interests || '';
    merged.user.values = merged.user.values || '';
    merged.user.environment = merged.user.environment || '';
  }

  return merged;
}

export function loadAppData(): AppData {
  if (typeof window === 'undefined') return { ...INITIAL_APP_DATA };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...INITIAL_APP_DATA };
    const parsed = JSON.parse(raw);
    return migrate(parsed);
  } catch (e) {
    console.error('loadAppData failed:', e);
    return { ...INITIAL_APP_DATA };
  }
}

export function saveAppData(data: AppData): { ok: boolean; error?: string } {
  if (typeof window === 'undefined') return { ok: false, error: 'window unavailable' };
  try {
    const json = JSON.stringify(data);
    localStorage.setItem(STORAGE_KEY, json);
    return { ok: true };
  } catch (e: unknown) {
    const err = e as { name?: string; message?: string };
    // Quota exceeded 等
    if (err?.name === 'QuotaExceededError' || /quota/i.test(err?.message || '')) {
      return { ok: false, error: 'ストレージ容量が足りません。古いデータの削除やエクスポートを検討してください。' };
    }
    console.error('saveAppData failed:', e);
    return { ok: false, error: err?.message || '保存に失敗しました' };
  }
}

export function exportAppData(data: AppData): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'TARUSHIRU',
      version: CURRENT_DATA_VERSION,
      data,
    },
    null,
    2,
  );
}

export function tryParseBackup(json: string): AppData | null {
  try {
    const obj = JSON.parse(json);
    // 直接 AppData 形式 or ラップ形式
    const candidate = obj?.data || obj;
    if (candidate && typeof candidate === 'object') {
      return migrate(candidate);
    }
    return null;
  } catch {
    return null;
  }
}

// おおよその localStorage 使用量（文字列長ベース、UTF-16なので ×2 するとバイト数の目安）
export function estimateStorageBytes(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return 0;
    return raw.length * 2;
  } catch {
    return 0;
  }
}
