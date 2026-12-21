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
    const { entries, periodA, periodB } = (await request.json()) as {
      entries: IncomingEntry[];
      periodA: { from: string; to: string; label: string };
      periodB: { from: string; to: string; label: string };
    };

    const inA = entries.filter((e) => e.date.slice(0, 10) >= periodA.from && e.date.slice(0, 10) <= periodA.to);
    const inB = entries.filter((e) => e.date.slice(0, 10) >= periodB.from && e.date.slice(0, 10) <= periodB.to);

    if (inA.length < 2 || inB.length < 2) {
      return NextResponse.json({
        changes: [], invariants: [],
        narrative: '比較には各期間で2件以上の日記が必要です。',
      });
    }

    const corpusA = inA.slice(0, 60).map((e) => `[${e.date.slice(0, 10)}] ${e.content.slice(0, 300)}`).join('\n');
    const corpusB = inB.slice(0, 60).map((e) => `[${e.date.slice(0, 10)}] ${e.content.slice(0, 300)}`).join('\n');

    const prompt = `
あなたは、二つの期間の日記を比較して、人の変化と不変を見出す内省分析者です。

## 期間A: ${periodA.label} (${periodA.from} 〜 ${periodA.to}, ${inA.length}件)
${corpusA}

## 期間B: ${periodB.label} (${periodB.from} 〜 ${periodB.to}, ${inB.length}件)
${corpusB}

以下を抽出してください:
- changes: 期間AからBへの変化（価値観・興味・考え方・感情のテーマ）を3〜7件
- invariants: 変わらずに大切にしていること、長年続いているテーマ 2〜5件
- narrative: 100〜200文字の、変化と不変を包み込む穏やかな文章

ルール:
- 断定しない。「〜する傾向があった→〜する傾向に変わった」
- 根拠がない変化は含めない
- 人格をスコア化しない

submit_evolution ツールで返してください。
    `.trim();

    const tool = {
      name: 'submit_evolution',
      description: '期間比較の変化と不変を返す',
      input_schema: {
        type: 'object' as const,
        properties: {
          changes: {
            type: 'array' as const,
            items: {
              type: 'object' as const,
              properties: {
                aspect: { type: 'string' as const },
                before: { type: 'string' as const },
                after: { type: 'string' as const },
                evidence: { type: 'string' as const },
              },
              required: ['aspect', 'before', 'after'],
            },
          },
          invariants: {
            type: 'array' as const,
            items: {
              type: 'object' as const,
              properties: {
                aspect: { type: 'string' as const },
                content: { type: 'string' as const },
              },
              required: ['aspect', 'content'],
            },
          },
          narrative: { type: 'string' as const },
        },
        required: ['changes', 'invariants', 'narrative'],
      },
    };

    const client = getAnthropicClient();
    const result = await callWithRetry(
      () =>
        client.messages.create({
          model: MODEL_DEEP,
          max_tokens: 2500,
          tools: [tool],
          tool_choice: { type: 'auto' },
          messages: [{ role: 'user', content: prompt }],
        }),
      'evolution-compare',
    );

    const toolBlock = result.content.find((b: { type: string }) => b.type === 'tool_use');
    const parsed = toolBlock && 'input' in toolBlock
      ? (toolBlock.input as object)
      : { changes: [], invariants: [], narrative: '' };

    return NextResponse.json({
      ...parsed,
      usage: { inputTokens: result.usage?.input_tokens || 0, outputTokens: result.usage?.output_tokens || 0, model: MODEL_DEEP },
    });
  } catch (error) {
    console.error('evolution-compare error:', error);
    return NextResponse.json({ changes: [], invariants: [], narrative: '' }, { status: 500 });
  }
}
