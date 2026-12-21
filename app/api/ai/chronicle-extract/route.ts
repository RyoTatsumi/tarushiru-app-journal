import { NextRequest, NextResponse } from 'next/server';
import { getAnthropicClient, MODEL_DEEP } from '@/lib/anthropic';
import { callWithRetry } from '@/lib/retry';

interface IncomingEntry {
  id: string;
  date: string;
  content: string;
}

const KINDS = ['turning_point', 'career', 'challenge', 'encounter', 'parting', 'travel', 'achievement', 'value_shift', 'experience'];

export async function POST(request: NextRequest) {
  try {
    const { entries } = (await request.json()) as { entries: IncomingEntry[] };
    const totalChars = (entries || []).reduce((sum, e) => sum + (e.content?.length || 0), 0);

    // 件数ではなく「総文字数」で判断（長い1件でも抽出可能に）
    if (!entries || entries.length === 0 || totalChars < 500) {
      return NextResponse.json({
        events: [],
        message: '日記の情報が足りません。もう少し記録を増やしてから再度お試しください。',
      });
    }

    // 長文は切らずに渡す（1件が巨大なインポートでもイベント抽出できるように）
    const sampled = entries.length > 300 ? entries.slice(-300) : entries;
    const perEntryLimit = entries.length <= 3 ? 8000 : entries.length <= 10 ? 2000 : 400;
    const corpus = sampled
      .map((e) => `[id:${e.id}][${e.date.slice(0, 10)}] ${e.content.slice(0, perEntryLimit)}`)
      .join('\n');

    const prompt = `
あなたは、ユーザーの文章から人生の年表に残すべき出来事を発見する伝記作家です。

以下のカテゴリーで、**文章の中に記述されている出来事**を抽出してください:
- turning_point: 人生の転機
- career: 仕事・キャリアの変化
- challenge: 大きな挑戦
- encounter: 出会い
- parting: 別れ
- travel: 引っ越し・旅行・海外経験
- achievement: 達成した目標
- value_shift: 思想・価値観の変化
- experience: 印象的な体験

## ルール
1. 文章に書かれている事柄を抽出する。はっきりした時期がなくても、本文中に「◯◯年」「◯◯歳の時」「大学時代」「社会人になって」などの手がかりがあれば読み取る
2. date: 可能なら YYYY-MM-DD。年月だけなら YYYY-MM-01、年だけなら YYYY-01-01。全く不明なら日記のメタ日付 (ID横の日付) をそのまま使う
3. 1〜50件。無理に多く作らない
4. title は10〜25文字で簡潔に
5. description は50〜150文字。本人の言葉や文脈をにじませる
6. 各イベントの entryIds に根拠となった日記のIDを添える
7. 推測で創作しない。文章にヒントがないものは出さない

## インポート文書の扱い
- 1件の中に複数の時代が含まれている可能性あり → 複数のイベントに分解する
- 「◯年に起業した」「◯◯歳で結婚」など時系列の記述を漏らさず抽出

文章 (計${entries.length}件 / 約${totalChars}文字):
${corpus}

submit_chronicle で返してください。
    `.trim();

    const tool = {
      name: 'submit_chronicle',
      description: '人生の年表イベントを返す',
      input_schema: {
        type: 'object' as const,
        properties: {
          events: {
            type: 'array' as const,
            items: {
              type: 'object' as const,
              properties: {
                date: { type: 'string' as const, description: 'YYYY-MM-DD' },
                kind: { type: 'string' as const, enum: KINDS },
                title: { type: 'string' as const },
                description: { type: 'string' as const },
                entryIds: { type: 'array' as const, items: { type: 'string' as const } },
              },
              required: ['date', 'kind', 'title', 'description', 'entryIds'],
            },
          },
        },
        required: ['events'],
      },
    };

    const client = getAnthropicClient();
    const result = await callWithRetry(
      () =>
        client.messages.create({
          model: MODEL_DEEP,
          max_tokens: 3000,
          tools: [tool],
          tool_choice: { type: 'auto' },
          messages: [{ role: 'user', content: prompt }],
        }),
      'chronicle-extract',
    );

    const toolBlock = result.content.find((b: { type: string }) => b.type === 'tool_use');
    const parsed = toolBlock && 'input' in toolBlock ? (toolBlock.input as { events: unknown[] }) : { events: [] };

    return NextResponse.json({
      ...parsed,
      usage: { inputTokens: result.usage?.input_tokens || 0, outputTokens: result.usage?.output_tokens || 0, model: MODEL_DEEP },
    });
  } catch (error) {
    console.error('chronicle-extract error:', error);
    return NextResponse.json({ events: [], error: '分析に失敗しました。' }, { status: 500 });
  }
}
