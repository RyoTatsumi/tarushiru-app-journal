import { NextRequest, NextResponse } from 'next/server';
import { getAnthropicClient, MODEL_DEEP } from '@/lib/anthropic';
import { callWithRetry } from '@/lib/retry';

interface IncomingEntry {
  id: string;
  date: string;
  content: string;
}

export async function POST(request: NextRequest) {
  try {
    const { entries } = (await request.json()) as { entries: IncomingEntry[] };
    const totalChars = (entries || []).reduce((sum, e) => sum + (e.content?.length || 0), 0);
    if (!entries || entries.length === 0 || totalChars < 500) {
      return NextResponse.json({ nodes: [], message: '記録の情報が足りません。' });
    }

    const sampled = entries.length > 250 ? entries.slice(-250) : entries;
    const perEntryLimit = sampled.length <= 3 ? 6000 : sampled.length <= 10 ? 1500 : 250;
    const corpus = sampled.map((e) => `[id:${e.id}][${e.date.slice(0, 10)}] ${e.content.slice(0, perEntryLimit)}`).join('\n');

    const prompt = `
あなたは、ユーザーの日記から興味・関心の領域を抽出する分析者です。

以下の日記から、本人が繰り返し触れている興味・学び・探究テーマを抽出してください。

## ルール
1. 具体的な分野名・テーマ名 (例: AI, 音楽, 哲学, 禅, 投資, 筋トレ, 料理)
2. 3回以上触れられているものだけ
3. status:
   - 'active': 直近1ヶ月以内にも言及
   - 'dormant': 言及が途絶えて3ヶ月以上
   - 'past': 1年以上言及なし
4. 10〜30個程度
5. connections: 複数の関心が結びついていればペアを提示（例: AI → 哲学）

日記:
${corpus}

submit_interests で返してください。
    `.trim();

    const tool = {
      name: 'submit_interests',
      description: '興味関心ノードと接続を返す',
      input_schema: {
        type: 'object' as const,
        properties: {
          nodes: {
            type: 'array' as const,
            items: {
              type: 'object' as const,
              properties: {
                name: { type: 'string' as const },
                firstMentioned: { type: 'string' as const },
                lastMentioned: { type: 'string' as const },
                mentionCount: { type: 'number' as const },
                relatedEntryIds: { type: 'array' as const, items: { type: 'string' as const } },
                status: { type: 'string' as const, enum: ['active', 'dormant', 'past'] },
                category: { type: 'string' as const },
              },
              required: ['name', 'firstMentioned', 'lastMentioned', 'mentionCount', 'relatedEntryIds', 'status'],
            },
          },
          connections: {
            type: 'array' as const,
            items: {
              type: 'object' as const,
              properties: {
                from: { type: 'string' as const },
                to: { type: 'string' as const },
                reason: { type: 'string' as const },
              },
              required: ['from', 'to', 'reason'],
            },
          },
        },
        required: ['nodes'],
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
      'interest-extract',
    );

    const toolBlock = result.content.find((b: { type: string }) => b.type === 'tool_use');
    const parsed = toolBlock && 'input' in toolBlock ? (toolBlock.input as object) : { nodes: [] };

    return NextResponse.json({ ...parsed });
  } catch (error) {
    console.error('interest-extract error:', error);
    return NextResponse.json({ nodes: [], error: '分析に失敗しました。' }, { status: 500 });
  }
}
