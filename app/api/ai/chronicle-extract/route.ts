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
    if (!entries || entries.length < 5) {
      return NextResponse.json({ events: [], message: '日記が5件以上必要です。' });
    }

    const sampled = entries.length > 300 ? entries.slice(-300) : entries;
    const corpus = sampled
      .map((e) => `[id:${e.id}][${e.date.slice(0, 10)}] ${e.content.slice(0, 400)}`)
      .join('\n');

    const prompt = `
あなたは、ユーザーの日記から人生の年表に残すべき出来事を発見する伝記作家です。

以下のカテゴリーで、**日記の中に明確に記述されている出来事**を抽出してください:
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
1. 日記に明確に書かれている事柄だけ抽出。推測は禁止
2. 1〜30件程度（無理に多く作らない）
3. title は10〜25文字で簡潔に
4. description は50〜100文字
5. 各イベントの entryIds に根拠日記のIDを添える

日記:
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
