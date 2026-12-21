// AI API 使用量とコストの簡易トラッキング（クライアント側の見える化用）
// 正確な請求額は Anthropic 管理画面が正。ここはユーザー体感のための推定値。

import { ApiCostData, ApiCostEntry } from '@/types';

// Claude Sonnet 5.5 / Haiku 5.5 の暫定価格（USD / MTok）
// 実際の価格は変動するため定期的に更新する想定
const PRICING: Record<string, { input: number; output: number }> = {
  'claude-sonnet-5-5': { input: 3.0, output: 15.0 },
  'claude-haiku-5-5':  { input: 0.80, output: 4.0 },
  // フォールバック
  default:            { input: 3.0, output: 15.0 },
};

export function estimateCostUsd(model: string, inputTokens: number, outputTokens: number): number {
  const p = PRICING[model] || PRICING.default;
  const inUsd = (inputTokens / 1_000_000) * p.input;
  const outUsd = (outputTokens / 1_000_000) * p.output;
  return Math.round((inUsd + outUsd) * 1_000_000) / 1_000_000;
}

const STORAGE_KEY = 'tarushiru_api_cost';

export function recordApiCall(entry: Omit<ApiCostEntry, 'estimatedCostUsd'>): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = loadApiCost();
    const full: ApiCostEntry = {
      ...entry,
      estimatedCostUsd: estimateCostUsd(entry.model, entry.inputTokens, entry.outputTokens),
    };
    existing.entries.push(full);
    // 直近1000件のみ保持
    if (existing.entries.length > 1000) {
      existing.entries = existing.entries.slice(-1000);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
  } catch (e) {
    console.warn('recordApiCall failed:', e);
  }
}

export function loadApiCost(): ApiCostData {
  if (typeof window === 'undefined') return { entries: [] };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { entries: [] };
    return JSON.parse(raw);
  } catch {
    return { entries: [] };
  }
}

export function getMonthlyUsd(month?: string): number {
  const prefix = month || new Date().toISOString().slice(0, 7); // YYYY-MM
  const data = loadApiCost();
  return data.entries
    .filter((e) => e.date.startsWith(prefix))
    .reduce((sum, e) => sum + e.estimatedCostUsd, 0);
}

export function getTotalUsd(): number {
  const data = loadApiCost();
  return data.entries.reduce((sum, e) => sum + e.estimatedCostUsd, 0);
}

export function resetApiCost(): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ entries: [], lastReset: new Date().toISOString() }));
}
