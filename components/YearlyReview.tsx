'use client';

import React, { useMemo, useState } from 'react';
import { JournalEntry, UserProfile } from '@/types';
import { generateYearlyReview } from '@/lib/aiService';
import { Sparkles, Download } from 'lucide-react';

interface Props {
  entries: JournalEntry[];
  profile: UserProfile | null;
}

interface ReviewData {
  summary: string;
  highlights: string[];
  changes: string[];
  growth: string[];
  nextQuestion: string;
  symbolWord: string;
}

export const YearlyReview: React.FC<Props> = ({ entries, profile }) => {
  const now = new Date();
  const [year, setYear] = useState<string>(String(now.getFullYear()));
  const [data, setData] = useState<ReviewData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const e of entries) {
      years.add(e.date.slice(0, 4));
    }
    years.add(String(now.getFullYear()));
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [entries, now]);

  const count = useMemo(() => entries.filter((e) => e.date.startsWith(year)).length, [entries, year]);

  const handleGenerate = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await generateYearlyReview(entries, profile, year);
      if (!res.summary) {
        setError('振り返りを生成できませんでした。');
      }
      setData(res);
    } catch (e) {
      console.error(e);
      setError('生成に失敗しました。');
    } finally {
      setIsLoading(false);
    }
  };

  const exportMarkdown = () => {
    if (!data) return;
    const lines: string[] = [];
    lines.push(`# ${year}年の振り返り`);
    lines.push(`\n**${data.symbolWord}**\n`);
    lines.push(data.summary + '\n');
    if (data.highlights.length) {
      lines.push('## ハイライト');
      data.highlights.forEach((h) => lines.push(`- ${h}`));
    }
    if (data.changes.length) {
      lines.push('\n## 自己認識の変化');
      data.changes.forEach((c) => lines.push(`- ${c}`));
    }
    if (data.growth.length) {
      lines.push('\n## 成長');
      data.growth.forEach((g) => lines.push(`- ${g}`));
    }
    if (data.nextQuestion) {
      lines.push('\n## 来年への問い');
      lines.push(`> ${data.nextQuestion}`);
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yearly-review-${year}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-32">
      <div className="bg-gradient-to-br from-amber-50 to-rose-50 rounded-2xl p-6">
        <h2 className="text-xl font-bold text-navy-900 mb-2">YEARLY REVIEW</h2>
        <p className="text-sm text-gray-600 leading-relaxed">
          1年間の記録を美しい振り返りに変える。あなたの人生の記念品に。
        </p>
        <div className="mt-3 flex gap-2">
          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="flex-1 p-2 bg-white border border-gray-200 rounded text-sm"
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>{y}年 ({entries.filter((e) => e.date.startsWith(y)).length}件)</option>
            ))}
          </select>
          <button
            onClick={handleGenerate}
            disabled={isLoading || count < 5}
            className="px-4 py-2 bg-navy-900 text-white rounded-lg text-sm font-medium disabled:opacity-50 inline-flex items-center gap-1"
          >
            <Sparkles size={14} />
            {isLoading ? '生成中…' : '生成'}
          </button>
        </div>
        {count < 5 && (
          <div className="mt-2 text-xs text-amber-700">※ 5件以上の日記がある年を選んでください</div>
        )}
      </div>

      {error && <div className="text-sm text-rose-700 bg-rose-50 p-3 rounded">{error}</div>}

      {data && data.summary && (
        <div className="bg-gradient-to-b from-white to-rose-50 rounded-2xl p-6 shadow-sm space-y-6">
          <div className="text-center">
            <div className="text-xs text-gray-500">{year}年を象徴する言葉</div>
            <div className="text-3xl font-bold text-navy-900 mt-2">{data.symbolWord}</div>
          </div>

          <div className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{data.summary}</div>

          {data.highlights.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-navy-900 mb-2">ハイライト</div>
              <ul className="space-y-1 text-sm text-gray-700">
                {data.highlights.map((h, i) => (
                  <li key={i}>・{h}</li>
                ))}
              </ul>
            </div>
          )}

          {data.changes.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-navy-900 mb-2">自己認識の変化</div>
              <ul className="space-y-1 text-sm text-gray-700">
                {data.changes.map((c, i) => (
                  <li key={i}>・{c}</li>
                ))}
              </ul>
            </div>
          )}

          {data.growth.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-navy-900 mb-2">成長</div>
              <ul className="space-y-1 text-sm text-gray-700">
                {data.growth.map((g, i) => (
                  <li key={i}>・{g}</li>
                ))}
              </ul>
            </div>
          )}

          {data.nextQuestion && (
            <div className="bg-indigo-50 border-l-4 border-indigo-300 p-3 rounded">
              <div className="text-xs text-indigo-700 mb-1">来年への問い</div>
              <div className="text-sm text-navy-900 italic">{data.nextQuestion}</div>
            </div>
          )}

          <button
            onClick={exportMarkdown}
            className="w-full py-2 bg-white text-navy-900 border border-gray-200 rounded-lg text-sm inline-flex items-center justify-center gap-2"
          >
            <Download size={14} /> Markdownで保存
          </button>
        </div>
      )}
    </div>
  );
};
