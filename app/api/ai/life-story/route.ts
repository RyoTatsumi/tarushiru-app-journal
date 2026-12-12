import { NextRequest, NextResponse } from 'next/server';
import { getAnthropicClient, MODEL } from '@/lib/anthropic';
import { callWithRetry } from '@/lib/retry';

/**
 * Life Story: Generates a novel-style narrative of the user's life
 * using profile, career history, journal entries, and key achievements.
 */
export async function POST(request: NextRequest) {
  try {
    const { profile, entries, goals, tone } = await request.json();

    const careerHistoryText = profile?.careerHistory && profile.careerHistory.length > 0
      ? profile.careerHistory.map((c: { company: string; role: string; period: string; achievements?: string[]; decisionReason?: string }) =>
          `- ${c.period} / ${c.company} / ${c.role}
            実績: ${c.achievements?.join('、') || '-'}
            選んだ理由: ${c.decisionReason || '-'}`
        ).join('\n\n')
      : '';

    const achievementsText = profile?.keyAchievements && profile.keyAchievements.length > 0
      ? profile.keyAchievements.map((a: string) => `- ${a}`).join('\n')
      : '';

    // Pick representative entries (first, mid-points, recent) to build a timeline
    const sampleEntries = entries && entries.length > 0
      ? (() => {
          const sorted = [...entries].sort((a: { date: string }, b: { date: string }) =>
            new Date(a.date).getTime() - new Date(b.date).getTime()
          );
          const picked: typeof sorted = [];
          const n = sorted.length;
          const step = Math.max(1, Math.floor(n / 15));
          for (let i = 0; i < n; i += step) picked.push(sorted[i]);
          if (!picked.includes(sorted[n - 1])) picked.push(sorted[n - 1]);
          return picked.slice(0, 20);
        })()
      : [];

    const entriesText = sampleEntries.map((e: { date: string; content: string; analysis?: { themes?: string[] } }) =>
      `[${new Date(e.date).toLocaleDateString('ja-JP')}] ${e.content.slice(0, 200)} ${e.analysis?.themes ? `(テーマ: ${e.analysis.themes.join(', ')})` : ''}`
    ).join('\n');

    const toneDesc = tone === 'novel' ? '小説のような物語風、情景描写を交えて'
                   : tone === 'documentary' ? 'ドキュメンタリー風、事実を淡々と'
                   : tone === 'myth' ? '神話/英雄譚のような象徴的な語り'
                   : '温かく人間味のある語り';

    const prompt = `
      あなたは、ユーザーの人生を一つの物語として紡ぐ「人生編纂者」です。
      以下の素材から、章立てされた「あなたの人生の物語」を生成してください。

      [プロフィール]
      - 名前: ${profile?.name || 'あなた'}
      - 才能: ${profile?.strengths?.join(', ') || '不明'}
      - 価値観: ${profile?.values || '不明'}
      - 人生哲学: ${profile?.lifePhilosophy || '不明'}
      - 興味: ${profile?.interests || '不明'}

      [経歴の軌跡]
      ${careerHistoryText || '経歴データなし'}

      [主な実績]
      ${achievementsText || '実績データなし'}

      [現在の目標]
      ${goals && goals.length > 0 ? goals.map((g: { title: string }) => `- ${g.title}`).join('\n') : 'なし'}

      [日記からの抜粋（時系列）]
      ${entriesText || '日記データなし'}

      ## 執筆の方針
      - トーン: ${toneDesc}
      - 章構成例: 「原点」「選択」「挫折」「気づき」「再出発」「現在地」「これから」など、ユーザーの人生に合うものを選ぶ
      - 各章200〜400文字、全体で1500〜2500文字
      - 二人称「あなた」で語る（主人公視点）
      - 日記の断片を物語の「情景」として織り込む
      - 事実の捏造はしない。データにないことは書かない
      - 最後に「まだ続く物語」として未来への余白を残す

      マークダウン形式で、章タイトルは ### で。
    `;

    const response = await callWithRetry(async () => {
      return await getAnthropicClient().messages.create({
        model: MODEL,
        max_tokens: 4000,
        messages: [{ role: 'user', content: prompt }],
      });
    }, 'lifeStory');

    const text = response.content[0].type === 'text' ? response.content[0].text : '';
    return NextResponse.json({ result: text });
  } catch (error) {
    console.error('Life Story Error:', error);
    return NextResponse.json({
      result: 'ライフストーリーの生成中にエラーが発生しました。しばらく時間を置いてから再度お試しください。'
    });
  }
}
