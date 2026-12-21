import { NextRequest, NextResponse } from 'next/server';
import { getAnthropicClient, MODEL_DEEP } from '@/lib/anthropic';
import { callWithRetry } from '@/lib/retry';

// 15カテゴリすべて
const CATEGORIES = [
  { key: 'values', label: '価値観' },
  { key: 'desires', label: '欲求・原動力' },
  { key: 'strengths', label: '強み・能力' },
  { key: 'interests', label: '興味・関心' },
  { key: 'thinking_patterns', label: '思考パターン' },
  { key: 'action_patterns', label: '行動パターン' },
  { key: 'energy_sources', label: 'エネルギーが湧く条件' },
  { key: 'energy_drains', label: 'エネルギーを消耗する条件' },
  { key: 'fulfillment', label: '充実感を得やすい活動' },
  { key: 'stressors', label: 'ストレスを感じやすい状況' },
  { key: 'relationships', label: '大切にしている人間関係' },
  { key: 'ideal_life', label: '理想の働き方・生き方' },
  { key: 'current_theme', label: '現在の人生のテーマ' },
  { key: 'conflicts', label: '人生における葛藤' },
  { key: 'unknowns', label: 'まだ理解できていない自分' },
];

interface IncomingEntry {
  id: string;
  date: string;
  content: string;
  analysis?: { themes?: string[]; emotions?: Record<string, number> };
}

export async function POST(request: NextRequest) {
  try {
    const { entries, profile } = (await request.json()) as {
      entries: IncomingEntry[];
      profile?: { name?: string };
    };

    const totalChars = (entries || []).reduce((sum, e) => sum + (e.content?.length || 0), 0);
    if (!entries || entries.length === 0 || totalChars < 500) {
      return NextResponse.json({
        items: [],
        message: '記録の情報が足りません。もう少し日記やインポートを増やしてから再度お試しください。',
      });
    }

    // 件数が多すぎると費用が膨らむので、直近200件 + 古いサンプル20件に絞る
    const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
    const sampled: IncomingEntry[] =
      sorted.length <= 220
        ? sorted
        : [
            ...sorted.slice(0, 20),           // 最古の20件
            ...sorted.slice(-200),            // 直近200件
          ];

    // 1件あたりの文字数制限を件数に応じて調整（少ない時は厚く取る）
    const perEntryLimit = sampled.length <= 3 ? 8000 : sampled.length <= 10 ? 2000 : 400;
    const corpus = sampled
      .map((e) => `[id:${e.id}][${e.date.slice(0, 10)}] ${e.content.slice(0, perEntryLimit)}`)
      .join('\n');

    const prompt = `
あなたは、ユーザーの日記を横断的に読み込み、「自分の取扱説明書」を生成する内省サポーターです。
15のカテゴリーについて、**日記の中に明確な根拠がある場合のみ**、短く本質的な一文を抽出してください。

## 厳格なルール
1. **根拠が足りない項目は出さない**: 日記3件以上で裏付けられない項目は \`items\` に含めない。無理に結論を作らない。
2. **断定しない**: 「〜である」より「〜する傾向がある」「〜を大切にしているように見える」など、仮説のトーン。
3. **原文の日付とIDを必ず引く**: 各項目に evidence として entryId・date・excerpt(100文字以内)を2〜3件添える。
4. **AIペルソナ名・MBTI名・遺伝子タイプ名は使わない**: 日記から読み取れる本人の言葉と行動のみを根拠にする。
5. **カテゴリーは以下の15種**:
${CATEGORIES.map((c) => `   - ${c.key}: ${c.label}`).join('\n')}
6. **confidence**: 根拠の多さと一貫性で 0.3〜1.0 で付ける（低いなら正直に低く）。
7. **content**: 60〜120文字の一文。箇条書きでなく滑らかな日本語。
8. **unknowns カテゴリー**: 日記で触れられていないが本人にとって重要そうな領域、あるいは繰り返し出てくるが本人が言語化できていないテーマがあれば1〜2件。

## ユーザー
名前: ${profile?.name || '記録者'}

## 日記コーパス (${sampled.length}件)
${corpus}

submit_profile ツールで JSON を返してください。
    `.trim();

    const tool = {
      name: 'submit_profile',
      description: 'ユーザーの取扱説明書を構造化して返す',
      input_schema: {
        type: 'object' as const,
        properties: {
          items: {
            type: 'array' as const,
            items: {
              type: 'object' as const,
              properties: {
                category: {
                  type: 'string' as const,
                  enum: CATEGORIES.map((c) => c.key),
                },
                content: { type: 'string' as const },
                confidence: { type: 'number' as const },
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
              required: ['category', 'content', 'confidence', 'evidence'],
            },
          },
        },
        required: ['items'],
      },
    };

    const client = getAnthropicClient();
    const result = await callWithRetry(
      () =>
        client.messages.create({
          model: MODEL_DEEP,
          max_tokens: 4000,
          tools: [tool],
          tool_choice: { type: 'auto' },
          messages: [{ role: 'user', content: prompt }],
        }),
      'profile-analysis',
    );

    const toolBlock = result.content.find((b: { type: string }) => b.type === 'tool_use');
    const parsed = toolBlock && 'input' in toolBlock ? (toolBlock.input as { items: unknown[] }) : { items: [] };

    const usage = {
      inputTokens: result.usage?.input_tokens || 0,
      outputTokens: result.usage?.output_tokens || 0,
      model: MODEL_DEEP,
    };

    return NextResponse.json({ ...parsed, usage });
  } catch (error) {
    console.error('profile-analysis error:', error);
    return NextResponse.json(
      { items: [], error: '分析に失敗しました。時間をおいて再度お試しください。' },
      { status: 500 },
    );
  }
}
