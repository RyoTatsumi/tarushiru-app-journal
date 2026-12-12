import { NextRequest, NextResponse } from 'next/server';
import { getAnthropicClient, MODEL_FAST as MODEL } from '@/lib/anthropic';
import { callWithRetry } from '@/lib/retry';

const AVAILABLE_TAGS = [
  'sleep', 'health', 'skin', 'values', 'finance',
  'mindfulness', 'relationships', 'career', 'creativity'
];

const TAG_LABELS: Record<string, string> = {
  sleep: '睡眠', health: '健康', skin: '美容',
  values: '価値観', finance: 'お金', mindfulness: 'マインドフルネス',
  relationships: '人間関係', career: 'キャリア', creativity: '創造性',
};

export async function POST(request: NextRequest) {
  try {
    const { text } = await request.json();

    if (!text || text.length < 20) {
      return NextResponse.json({ tags: [] });
    }

    const prompt = `
      以下の日記テキストに最も関連する内省フォーカスタグを、重要度の高い順に最大3つ選んでください。

      利用可能なタグ:
      ${AVAILABLE_TAGS.map(t => `- ${t} (${TAG_LABELS[t]})`).join('\n')}

      日記:
      """
      ${text.slice(0, 1500)}
      """

      ## 判定ルール
      - 明らかに該当する内容があるタグのみ返す
      - 無理に3つ埋めない。該当なければ空配列
      - タグIDのみをJSON配列で返す（日本語ラベルではない）

      回答形式: {"tags": ["sleep", "mindfulness"]}
      JSON以外は一切出力しないでください。
    `;

    const response = await callWithRetry(async () => {
      return await getAnthropicClient().messages.create({
        model: MODEL,
        max_tokens: 150,
        messages: [{ role: 'user', content: prompt }],
      });
    }, 'suggestTags');

    const content = response.content[0].type === 'text' ? response.content[0].text : '';

    try {
      const match = content.match(/\{[\s\S]*\}/);
      if (!match) return NextResponse.json({ tags: [] });
      const parsed = JSON.parse(match[0]);
      const validTags = (parsed.tags || []).filter((t: string) => AVAILABLE_TAGS.includes(t));
      return NextResponse.json({ tags: validTags });
    } catch {
      return NextResponse.json({ tags: [] });
    }
  } catch (error) {
    console.error('Suggest Tags Error:', error);
    return NextResponse.json({ tags: [] });
  }
}
