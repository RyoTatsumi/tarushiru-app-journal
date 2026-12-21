import { NextRequest, NextResponse } from 'next/server';
import { getAnthropicClient, MODEL_DEEP } from '@/lib/anthropic';
import { callWithRetry } from '@/lib/retry';
import { personaInstruction } from '@/lib/persona';

interface IncomingEntry {
  id: string;
  date: string;
  content: string;
  analysis?: { themes?: string[]; emotions?: Record<string, number> };
}

export async function POST(request: NextRequest) {
  try {
    const { entries, profile, year } = (await request.json()) as {
      entries: IncomingEntry[];
      profile?: { name?: string; aiPersona?: string };
      year: string;
    };

    const inYear = entries.filter((e) => e.date.startsWith(year));
    if (inYear.length < 5) {
      return NextResponse.json({
        summary: `${year}年の日記は${inYear.length}件です。もう少し記録が溜まると、総合的な振り返りが可能になります。`,
        highlights: [], changes: [], growth: [], nextQuestion: '', symbolWord: '',
      });
    }

    const corpus = inYear
      .map((e) => `[${e.date.slice(0, 10)}] ${e.content.slice(0, 250)}`)
      .join('\n');

    const prompt = `
あなたは、ユーザーの1年間の日記を読み返し、美しく深い年間振り返りを作成する内省の伴走者です。

対象: ${year}年 (${inYear.length}件の日記)

以下を抽出してください:
- summary: 300〜500文字の総括。ドキュメンタリー風ではなく、本人の人生を愛おしく語り直すトーン
- highlights: 印象的な出来事・瞬間を3〜6件（短い一文）
- changes: この1年での自己認識・価値観の変化を2〜5件
- growth: 本人が成長した点、新しく手にしたもの 2〜5件
- nextQuestion: 翌年に向けて投げかけたい、深く穏やかな問い 1つ
- symbolWord: この1年を象徴する一語（漢字1〜3文字 or 短い日本語）

トーン: ${personaInstruction(profile?.aiPersona)}
- 批判・採点はしない
- 人生をゲーム化しない
- 「あなたは◯◯だ」と断定しない

日記:
${corpus}

submit_yearly_review ツールで返してください。
    `.trim();

    const tool = {
      name: 'submit_yearly_review',
      description: '年間振り返りを返す',
      input_schema: {
        type: 'object' as const,
        properties: {
          summary: { type: 'string' as const },
          highlights: { type: 'array' as const, items: { type: 'string' as const } },
          changes: { type: 'array' as const, items: { type: 'string' as const } },
          growth: { type: 'array' as const, items: { type: 'string' as const } },
          nextQuestion: { type: 'string' as const },
          symbolWord: { type: 'string' as const },
        },
        required: ['summary', 'highlights', 'changes', 'growth', 'nextQuestion', 'symbolWord'],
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
      'yearly-review',
    );

    const toolBlock = result.content.find((b: { type: string }) => b.type === 'tool_use');
    const parsed = toolBlock && 'input' in toolBlock
      ? (toolBlock.input as object)
      : { summary: '', highlights: [], changes: [], growth: [], nextQuestion: '', symbolWord: '' };

    return NextResponse.json({
      ...parsed,
      usage: { inputTokens: result.usage?.input_tokens || 0, outputTokens: result.usage?.output_tokens || 0, model: MODEL_DEEP },
    });
  } catch (error) {
    console.error('yearly-review error:', error);
    return NextResponse.json({ summary: '', highlights: [], changes: [], growth: [], nextQuestion: '', symbolWord: '' }, { status: 500 });
  }
}
