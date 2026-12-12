import Anthropic from '@anthropic-ai/sdk';

export function getAnthropicClient() {
  const apiKey = process.env.TARUSHIRU_ANTHROPIC_KEY || process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error('TARUSHIRU_ANTHROPIC_KEY is not set');
  }
  return new Anthropic({ apiKey });
}

// 軽量タスク用（短いサマリー、キャリア要約、相性診断、タグ推薦など）
export const MODEL_FAST = 'claude-haiku-4-5-20251001';

// 深い分析用（日記分析、月次サマリー、プロフィール自動抽出、資産戦略、遺伝子解析、ライフストーリー）
export const MODEL_DEEP = 'claude-sonnet-4-5-20250929';

// 既存コード互換用（デフォルト = DEEP）
export const MODEL = MODEL_DEEP;
