import { NextRequest, NextResponse } from 'next/server';
import { getAnthropicClient, MODEL } from '@/lib/anthropic';
import { callWithRetry } from '@/lib/retry';

/**
 * Self-dialogue: Generates a letter from past-self to now, or from future-self to now.
 * mode: 'past_to_now' | 'future_to_now' | 'now_to_past' | 'now_to_future'
 */
export async function POST(request: NextRequest) {
  try {
    const { mode, profile, pastEntries, goals, yearsAgo, yearsAhead } = await request.json();

    const profileContext = profile ? `
      [現在のあなた]
      - 名前: ${profile.name || 'ユーザー'}
      - 才能: ${profile.strengths?.join(', ') || '不明'}
      - 価値観: ${profile.values || '不明'}
      - 人生哲学: ${profile.lifePhilosophy || '不明'}
      - 興味: ${profile.interests || '不明'}
      - 経歴: ${profile.careerSummary || '不明'}
    ` : '';

    const entrySummary = pastEntries && pastEntries.length > 0 ? `
      [過去の日記ハイライト（${pastEntries.length}件）]
      ${pastEntries.slice(0, 20).map((e: { date: string; content: string }) =>
        `- ${new Date(e.date).toLocaleDateString('ja-JP')}: ${e.content.slice(0, 150)}`
      ).join('\n')}
    ` : '';

    const goalsContext = goals && goals.length > 0 ? `
      [今の目標]
      ${goals.slice(0, 5).map((g: { title: string; category: string }) =>
        `- [${g.category}] ${g.title}`
      ).join('\n')}
    ` : '';

    let prompt = '';
    const yearsAgoNum = yearsAgo || 1;
    const yearsAheadNum = yearsAhead || 10;

    if (mode === 'past_to_now') {
      prompt = `
        あなたは、ユーザーの過去の日記と現在のプロフィールを深く読み込み、
        「${yearsAgoNum}年前の自分」として、今の自分に手紙を書きます。

        ${profileContext}
        ${entrySummary}

        ## 手紙の方針
        - ${yearsAgoNum}年前の自分視点で、今の自分に語りかける
        - 当時の価値観・悩み・希望を想像し、「あの頃の自分」の声として書く
        - 今の自分が立派になったことを認めつつ、当時の情熱や純粋さを思い出させる
        - 嘘にならないよう、日記に基づいた具体的な記憶に触れる
        - 600〜900文字、手紙の形式（「〇〇へ、」で始まり「〇〇年前の自分より」で締める）
        - 温かく、しかし当時の自分らしい素直さで
      `;
    } else if (mode === 'future_to_now') {
      prompt = `
        あなたは、ユーザーの現在のプロフィール・目標・価値観を深く読み込み、
        「${yearsAheadNum}年後の自分」として、今の自分に手紙を書きます。

        ${profileContext}
        ${goalsContext}

        ## 手紙の方針
        - ${yearsAheadNum}年後の自分視点で、今の自分に語りかける
        - 今の目標が叶った未来、または違う形で満たされた未来を想像
        - 「今やっておいてよかったこと」「今悩まなくてよかったこと」を伝える
        - 具体的で、しかし押しつけがましくなく、優しく背中を押す
        - 600〜900文字、手紙の形式（「〇〇へ、」で始まり「${yearsAheadNum}年後の自分より」で締める）
        - 希望と覚悟をにじませる
      `;
    } else if (mode === 'now_to_past') {
      prompt = `
        あなたは、ユーザーの現在と過去の日記を読み込み、
        「今の自分」から「${yearsAgoNum}年前の自分」に手紙を書きます。

        ${profileContext}
        ${entrySummary}

        ## 手紙の方針
        - 今の自分が過去の自分に語りかける
        - 当時の悩み・挫折・迷いに対して、今だからわかることを伝える
        - 「大丈夫、あなたは乗り越える」ではなく「あなたがそう感じるのは自然」という寄り添い
        - 600〜900文字、手紙形式
      `;
    } else {
      prompt = `
        あなたは、ユーザーの現在のプロフィール・目標を読み込み、
        「今の自分」から「${yearsAheadNum}年後の自分」に手紙を書きます。

        ${profileContext}
        ${goalsContext}

        ## 手紙の方針
        - 今の自分の希望・願い・覚悟を未来の自分に託す
        - ${yearsAheadNum}年後に忘れないでほしいこと、譲れないこと
        - 600〜900文字、手紙形式
      `;
    }

    const response = await callWithRetry(async () => {
      return await getAnthropicClient().messages.create({
        model: MODEL,
        max_tokens: 2000,
        messages: [{ role: 'user', content: prompt }],
      });
    }, 'selfDialogue');

    const text = response.content[0].type === 'text' ? response.content[0].text : '';
    return NextResponse.json({ result: text });
  } catch (error) {
    console.error('Self Dialogue Error:', error);
    return NextResponse.json({
      result: '手紙の生成中にエラーが発生しました。しばらく時間を置いてから再度お試しください。'
    });
  }
}
