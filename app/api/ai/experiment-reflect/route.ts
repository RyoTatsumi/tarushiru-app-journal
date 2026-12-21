import { NextRequest, NextResponse } from 'next/server';
import { getAnthropicClient, MODEL_DEEP } from '@/lib/anthropic';
import { callWithRetry } from '@/lib/retry';

export async function POST(request: NextRequest) {
  try {
    const { experiment, entries } = (await request.json()) as {
      experiment: { name: string; hypothesis: string; actions: string[]; metrics: string[] };
      entries: Array<{ id: string; date: string; content: string }>;
    };

    const corpus = entries.map((e) => `[${e.date.slice(0, 10)}] ${e.content.slice(0, 300)}`).join('\n');

    const prompt = `
あなたは、ユーザーの「人生の実験」の結果を読み解く内省の伴走者です。

実験: ${experiment.name}
仮説: ${experiment.hypothesis}
行動: ${experiment.actions.join('、')}
観察指標: ${experiment.metrics.join('、')}

期間中の日記:
${corpus}

以下を抽出してください:
- outcome: 実験の結果（1〜3文）。相関関係を因果と断定しない
- reflection: 仮説とのズレ、意外な発見、学び（3〜5文）
- nextSteps: 次に試したい実験の提案 2〜4個

ルール:
- 「〜すると〜になった」ではなく「〜する期間に〜という傾向があった」
- 複数要因を考慮する
- 本人の言葉を根拠にする

submit_experiment_reflection で返してください。
    `.trim();

    const tool = {
      name: 'submit_experiment_reflection',
      description: '実験の振り返りを返す',
      input_schema: {
        type: 'object' as const,
        properties: {
          outcome: { type: 'string' as const },
          reflection: { type: 'string' as const },
          nextSteps: { type: 'array' as const, items: { type: 'string' as const } },
        },
        required: ['outcome', 'reflection', 'nextSteps'],
      },
    };

    const client = getAnthropicClient();
    const result = await callWithRetry(
      () =>
        client.messages.create({
          model: MODEL_DEEP,
          max_tokens: 1500,
          tools: [tool],
          tool_choice: { type: 'auto' },
          messages: [{ role: 'user', content: prompt }],
        }),
      'experiment-reflect',
    );

    const toolBlock = result.content.find((b: { type: string }) => b.type === 'tool_use');
    const parsed = toolBlock && 'input' in toolBlock
      ? (toolBlock.input as object)
      : { outcome: '', reflection: '', nextSteps: [] };

    return NextResponse.json({ ...parsed });
  } catch (error) {
    console.error('experiment-reflect error:', error);
    return NextResponse.json({ outcome: '', reflection: '', nextSteps: [] }, { status: 500 });
  }
}
