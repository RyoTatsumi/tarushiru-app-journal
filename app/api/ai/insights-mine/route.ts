import { NextRequest, NextResponse } from 'next/server';
import { getAnthropicClient, MODEL_DEEP } from '@/lib/anthropic';
import { callWithRetry } from '@/lib/retry';

interface IncomingEntry {
  id: string;
  date: string;
  content: string;
  analysis?: { themes?: string[]; emotions?: Record<string, number> };
}

export async function POST(request: NextRequest) {
  try {
    const { entries } = (await request.json()) as { entries: IncomingEntry[] };

    const totalChars = (entries || []).reduce((sum, e) => sum + (e.content?.length || 0), 0);
    if (!entries || entries.length === 0 || totalChars < 800) {
      return NextResponse.json({
        insights: [],
        message: '記録の情報が足りません。もう少し日記やインポートを増やしてから再度お試しください。',
      });
    }

    // 直近180件を見る
    const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
    const sampled = sorted.length <= 180 ? sorted : sorted.slice(-180);

    const perEntryLimit = sampled.length <= 3 ? 6000 : sampled.length <= 10 ? 1500 : 400;
    const corpus = sampled
      .map((e) => `[id:${e.id}][${e.date.slice(0, 10)}] ${e.content.slice(0, perEntryLimit)}`)
      .join('\n');

    const from = sampled[0]?.date?.slice(0, 10) || '';
    const to = sampled[sampled.length - 1]?.date?.slice(0, 10) || '';

    const prompt = `
あなたは、複数の日記を横断して「この人自身についての発見」を見出す内省分析者です。
以下の日記から、単発の感想ではなく、**複数の日記にまたがる発見・パターン・因果の仮説**を抽出してください。

## 発見の例（イメージ）
- 新しいものを構想している時に充実感が高い傾向
- 睡眠不足の日に否定的な表現が増える
- 人との深い対話の後に新しい発想が生まれやすい
- 最近は成果より過程を大事にする言葉が増えている

## ルール
1. **仮説として提示する**: 「〜する傾向がある」「〜という可能性がある」
2. **根拠を必ず添える**: 2〜4件の evidence（entryId, date, 100文字以内の抜粋）
3. **単発の感想は含めない**: 最低3回以上の記録にまたがるパターンだけ
4. **断定や決めつけを避ける**: 本人を判定する言葉は使わない
5. **数量は3〜7個**: 無理に多く出さない
6. **rationale**: なぜその発見に至ったかを1〜2文で

対象期間: ${from} 〜 ${to} (${sampled.length}件)

日記コーパス:
${corpus}

submit_insights で結果を返してください。
    `.trim();

    const tool = {
      name: 'submit_insights',
      description: '自分についての発見を返す',
      input_schema: {
        type: 'object' as const,
        properties: {
          insights: {
            type: 'array' as const,
            items: {
              type: 'object' as const,
              properties: {
                content: { type: 'string' as const },
                rationale: { type: 'string' as const },
                evidence: {
                  type: 'array' as const,
                  items: {
                    type: 'object' as const,
                    properties: {
                      entryId: { type: 'string' as const },
                      date: { type: 'string' as const },
                      excerpt: { type: 'string' as const },
                    },
                    required: ['entryId', 'date', 'excerpt'],
                  },
                },
              },
              required: ['content', 'rationale', 'evidence'],
            },
          },
        },
        required: ['insights'],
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
      'insights-mine',
    );

    const toolBlock = result.content.find((b: { type: string }) => b.type === 'tool_use');
    const parsed =
      toolBlock && 'input' in toolBlock ? (toolBlock.input as { insights: unknown[] }) : { insights: [] };

    const usage = {
      inputTokens: result.usage?.input_tokens || 0,
      outputTokens: result.usage?.output_tokens || 0,
      model: MODEL_DEEP,
    };

    return NextResponse.json({
      ...parsed,
      period: { from, to },
      usage,
    });
  } catch (error) {
    console.error('insights-mine error:', error);
    return NextResponse.json({ insights: [], error: '分析に失敗しました。' }, { status: 500 });
  }
}
