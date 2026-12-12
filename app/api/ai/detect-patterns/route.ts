import { NextRequest, NextResponse } from 'next/server';
import { getAnthropicClient, MODEL } from '@/lib/anthropic';
import { callWithRetry } from '@/lib/retry';

/**
 * Pattern detection: finds personal patterns from recent entries vs. historical baseline.
 * Returns actionable alerts, not generic advice.
 */
export async function POST(request: NextRequest) {
  try {
    const { entries, profile } = await request.json();

    if (!entries || entries.length < 7) {
      return NextResponse.json({ alerts: [], insights: [] });
    }

    // Sort chronologically
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sorted = [...entries].sort((a: any, b: any) =>
      new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    // Recent 14 days vs. earlier baseline
    const now = new Date();
    const cutoff = new Date();
    cutoff.setDate(now.getDate() - 14);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const recent = sorted.filter((e: any) => new Date(e.date) >= cutoff);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const baseline = sorted.filter((e: any) => new Date(e.date) < cutoff).slice(-60);

    // Build compact data: emotions avg + focus tag numerics
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const summarize = (es: any[]) => {
      if (es.length === 0) return null;
      const avg: Record<string, { sum: number; count: number }> = {};
      const sleepData: number[] = [];
      const healthData: number[] = [];
      const skinData: number[] = [];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      es.forEach((e: any) => {
        if (e.analysis?.emotions) {
          Object.entries(e.analysis.emotions).forEach(([k, v]) => {
            if (typeof v === 'number') {
              if (!avg[k]) avg[k] = { sum: 0, count: 0 };
              avg[k].sum += v;
              avg[k].count += 1;
            }
          });
        }
        if (e.focusTags?.health?.sleepHours != null) sleepData.push(e.focusTags.health.sleepHours);
        if (e.focusTags?.health?.healthStatus != null) healthData.push(e.focusTags.health.healthStatus);
        if (e.focusTags?.beauty?.skinCondition != null) skinData.push(e.focusTags.beauty.skinCondition);
      });
      const emotions: Record<string, number> = {};
      Object.entries(avg).forEach(([k, v]) => {
        emotions[k] = Math.round((v.sum / v.count) * 100) / 100;
      });
      const avgNum = (arr: number[]) => arr.length > 0 ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10 : null;
      return {
        count: es.length,
        emotions,
        avgSleep: avgNum(sleepData),
        avgHealth: avgNum(healthData),
        avgSkin: avgNum(skinData),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        themes: Array.from(new Set(es.flatMap((e: any) => e.analysis?.themes || []))).slice(0, 10),
      };
    };

    const recentStats = summarize(recent);
    const baselineStats = summarize(baseline);

    const prompt = `
      あなたはユーザー個人のパターンアナリストです。
      最近14日のデータと過去のベースライン（${baselineStats?.count || 0}件）を比較し、
      そのユーザー固有のパターン・変化・早期警告を見つけてください。

      [ユーザー特性]
      - 才能: ${profile?.strengths?.join(', ') || '不明'}
      - 人生哲学: ${profile?.lifePhilosophy || '不明'}

      [最近14日（${recentStats?.count || 0}件）]
      感情平均: ${JSON.stringify(recentStats?.emotions || {})}
      平均睡眠: ${recentStats?.avgSleep ?? '不明'}h
      平均健康度: ${recentStats?.avgHealth ?? '不明'}/10
      平均肌コンディション: ${recentStats?.avgSkin ?? '不明'}/10
      頻出テーマ: ${(recentStats?.themes || []).join(', ')}

      [ベースライン（過去${baselineStats?.count || 0}件）]
      感情平均: ${JSON.stringify(baselineStats?.emotions || {})}
      平均睡眠: ${baselineStats?.avgSleep ?? '不明'}h
      平均健康度: ${baselineStats?.avgHealth ?? '不明'}/10
      平均肌コンディション: ${baselineStats?.avgSkin ?? '不明'}/10
      頻出テーマ: ${(baselineStats?.themes || []).join(', ')}

      ## 出力ルール
      以下のJSON形式で返してください。JSON以外は一切出力しない。

      {
        "alerts": [
          { "severity": "info|warn", "title": "短い警告", "detail": "具体的な数字を含む1〜2文" }
        ],
        "insights": [
          { "title": "気づき", "detail": "本人が自覚してないかもしれないパターン1〜2文" }
        ]
      }

      ## 判定ルール
      - alertsは「注意すべき具体的変化」のみ（例: 睡眠時間が平均-1.5h, ネガティブ感情+40%）
      - insightsは「隠れたパターン」（例: 睡眠不足の翌日は不安が増加）
      - データが薄い項目は言及しない
      - 一般論は書かない。このユーザー固有の数字・言葉のみ
      - 最大 alerts 3件、insights 3件
      - severity: info=小変化, warn=目立つ悪化
    `;

    const response = await callWithRetry(async () => {
      return await getAnthropicClient().messages.create({
        model: MODEL,
        max_tokens: 1500,
        messages: [{ role: 'user', content: prompt }],
      });
    }, 'detectPatterns');

    const content = response.content[0].type === 'text' ? response.content[0].text : '';
    try {
      const match = content.match(/\{[\s\S]*\}/);
      if (!match) return NextResponse.json({ alerts: [], insights: [] });
      const parsed = JSON.parse(match[0]);
      return NextResponse.json({
        alerts: parsed.alerts || [],
        insights: parsed.insights || [],
      });
    } catch {
      return NextResponse.json({ alerts: [], insights: [] });
    }
  } catch (error) {
    console.error('Pattern Detection Error:', error);
    return NextResponse.json({ alerts: [], insights: [] });
  }
}
