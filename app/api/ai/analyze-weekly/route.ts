import { NextRequest, NextResponse } from 'next/server';
import { getAnthropicClient, MODEL } from '@/lib/anthropic';
import { callWithRetry } from '@/lib/retry';
import { personaInstruction } from '@/lib/persona';

export async function POST(request: NextRequest) {
  try {
    const { entries, profile, goals, weekLabel } = await request.json();

    const profileContext = profile ? `
      [ユーザーの特性]
      - 名前: ${profile.name || 'ユーザー'}
      - 才能: ${profile.strengths?.join(', ') || '不明'}
      - 価値観: ${profile.values || '不明'}
      - 人生哲学: ${profile.lifePhilosophy || '不明'}
    ` : '';

    const goalsContext = goals && goals.length > 0 ? `
      [今期の目標]
      ${goals.slice(0, 5).map((g: { title: string; category: string; progress: number }) =>
        `- [${g.category}] ${g.title} (${g.progress}%)`
      ).join('\n')}
    ` : '';

    const entrySummary = entries.map((e: { date: string; content: string; analysis?: { emotions?: Record<string, number>; themes?: string[] } }) => {
      const emotionStr = e.analysis?.emotions
        ? Object.entries(e.analysis.emotions)
            .filter(([, v]) => (v as number) > 0.3)
            .sort(([, a], [, b]) => (b as number) - (a as number))
            .slice(0, 3)
            .map(([k, v]) => `${k}:${((v as number) * 10).toFixed(0)}`)
            .join(' ')
        : '';
      const themes = e.analysis?.themes?.join(', ') || '';
      return `- ${new Date(e.date).toLocaleDateString('ja-JP', { month: 'short', day: 'numeric', weekday: 'short' })}: ${e.content.slice(0, 200)} [感情: ${emotionStr}] [テーマ: ${themes}]`;
    }).join('\n');

    const prompt = `
      あなたはユーザーの1週間を振り返り、内省を深める「週次パーソナルアナリスト」です。

      ${profileContext}
      ${goalsContext}

      [${weekLabel}の日記データ（${entries.length}件）]
      ${entrySummary}

      ## 週次レポート作成の指針

      マークダウン形式で以下の構成で生成してください。

      ### 🪞 今週の自分
      - 一言で表すと、どんな1週間だったか（1文）
      - 主要な感情・テーマ

      ### 📈 感情の流れ
      - 週初→週中→週末での感情・エネルギーの変化
      - 高揚した瞬間と、沈んだ瞬間、その背景

      ### 🔍 繰り返されたパターン
      - 複数回出てきた言葉やテーマ、行動
      - それが示唆するもの（本人がまだ気づいていない可能性のあるもの）

      ### 🌱 気づきと来週の問い
      - この週から得られる気づき（1〜2つ）
      - 来週、自分に問いかけてみると良い問い（1つ、問いの形で）

      ## トーン
      - 内省を深めるため、答えではなく「問い」を残すことを重視
      - ${personaInstruction(profile?.aiPersona)}
      - 400〜700文字程度
      - プロフィール情報は内部で理解に使うが、直接言及しない
    `;

    const response = await callWithRetry(async () => {
      return await getAnthropicClient().messages.create({
        model: MODEL,
        max_tokens: 1800,
        messages: [{ role: 'user', content: prompt }],
      });
    }, 'generateWeeklyReport');

    const text = response.content[0].type === 'text' ? response.content[0].text : '';
    return NextResponse.json({ result: text });
  } catch (error) {
    console.error('Weekly Report Error:', error);
    return NextResponse.json({
      result: '週次レポートの生成中にエラーが発生しました。しばらく時間を置いてから再度お試しください。'
    });
  }
}
