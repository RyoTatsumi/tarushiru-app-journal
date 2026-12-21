'use client';

import React, { useState } from 'react';
import { Insight, JournalEntry } from '@/types';
import { generateInsights } from '@/lib/aiService';
import { Sparkles, Check, X, ChevronDown, ChevronUp, Lightbulb, Clock } from 'lucide-react';

interface Props {
  entries: JournalEntry[];
  insights: Insight[];
  onUpdate: (insights: Insight[]) => void;
}

export const Insights: React.FC<Props> = ({ entries, insights, onUpdate }) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'new' | 'checking' | 'approved'>('all');

  const handleGenerate = async () => {
    const totalChars = entries.reduce((sum, e) => sum + e.content.length, 0);
    if (entries.length === 0 || totalChars < 800) {
      setError('記録の情報が足りません。日記を書くか、過去の記録をインポートしてから再度お試しください。');
      return;
    }
    setIsAnalyzing(true);
    setError(null);
    try {
      const result = await generateInsights(entries);
      if (!result.insights || result.insights.length === 0) {
        setError('今回は新しい発見を抽出できませんでした。しばらく記録を続けてから再度お試しください。');
        setIsAnalyzing(false);
        return;
      }
      const now = new Date().toISOString();
      const newInsights: Insight[] = result.insights.map((r, idx) => ({
        id: `ins_${Date.now()}_${idx}`,
        content: r.content,
        rationale: r.rationale,
        evidence: r.evidence || [],
        period: result.period || { from: '', to: '' },
        status: 'new',
        createdAt: now,
        updatedAt: now,
      }));

      // 過去の発見を保持しつつ、重複は除外
      const existingContents = new Set(insights.map((i) => i.content));
      const uniqueNew = newInsights.filter((n) => !existingContents.has(n.content));
      onUpdate([...uniqueNew, ...insights]);
    } catch (e) {
      console.error(e);
      setError('分析に失敗しました。');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const updateInsight = (id: string, patch: Partial<Insight>) => {
    const now = new Date().toISOString();
    onUpdate(insights.map((i) => (i.id === id ? { ...i, ...patch, updatedAt: now } : i)));
  };

  const removeInsight = (id: string) => {
    onUpdate(insights.filter((i) => i.id !== id));
  };

  const filtered = insights.filter((i) => filter === 'all' || i.status === filter);
  const counts = {
    all: insights.length,
    new: insights.filter((i) => i.status === 'new').length,
    checking: insights.filter((i) => i.status === 'checking').length,
    approved: insights.filter((i) => i.status === 'approved').length,
  };

  return (
    <div className="space-y-6 pb-32">
      <div className="bg-gradient-to-br from-amber-50 to-rose-50 rounded-2xl p-6">
        <h2 className="text-xl font-bold text-navy-900 mb-2">INSIGHTS</h2>
        <p className="text-sm text-gray-600 leading-relaxed">
          日々の分析とは別に、複数の日記にまたがる発見を蓄積する場所。<br />
          仮説として受け取り、「検証中」「承認」「却下」で自分の理解を育てる。
        </p>
        <button
          onClick={handleGenerate}
          disabled={isAnalyzing || entries.length === 0}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white rounded-lg text-sm font-medium disabled:opacity-50"
        >
          <Sparkles size={16} />
          {isAnalyzing ? '発見を探す…' : '新しい発見を探す'}
        </button>
        {error && <div className="mt-3 text-sm text-rose-700 bg-rose-50 p-3 rounded-lg">{error}</div>}
      </div>

      {/* フィルタ */}
      {insights.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {([
            ['all', 'すべて'],
            ['new', '新規'],
            ['checking', '検証中'],
            ['approved', '承認済'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-3 py-1 rounded-full text-xs whitespace-nowrap ${
                filter === key ? 'bg-navy-900 text-white' : 'bg-gray-100 text-gray-600'
              }`}
            >
              {label} ({counts[key]})
            </button>
          ))}
        </div>
      )}

      <div className="space-y-3">
        {filtered.map((ins) => (
          <InsightCard
            key={ins.id}
            insight={ins}
            onStatusChange={(s) => updateInsight(ins.id, { status: s })}
            onRemove={() => removeInsight(ins.id)}
          />
        ))}
      </div>

      {insights.length === 0 && !isAnalyzing && (
        <div className="text-center py-12 text-gray-400 text-sm">
          まだ発見がありません。<br />
          5件以上の日記を書いてから「新しい発見を探す」を押してください。
        </div>
      )}
    </div>
  );
};

function InsightCard({
  insight,
  onStatusChange,
  onRemove,
}: {
  insight: Insight;
  onStatusChange: (s: Insight['status']) => void;
  onRemove: () => void;
}) {
  const [showDetail, setShowDetail] = useState(false);
  const badge =
    insight.status === 'approved'
      ? { text: '承認済', cls: 'bg-emerald-100 text-emerald-700' }
      : insight.status === 'checking'
        ? { text: '検証中', cls: 'bg-blue-100 text-blue-700' }
        : { text: '新規', cls: 'bg-amber-100 text-amber-700' };

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
      <div className="flex items-start gap-3">
        <Lightbulb size={18} className="text-amber-500 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className={`text-[10px] px-2 py-0.5 rounded ${badge.cls}`}>{badge.text}</span>
            {insight.period?.from && (
              <span className="text-[10px] text-gray-400 inline-flex items-center gap-1">
                <Clock size={10} /> {insight.period.from} 〜 {insight.period.to}
              </span>
            )}
          </div>
          <div className="text-sm text-gray-800 leading-relaxed">{insight.content}</div>
          <button
            onClick={() => setShowDetail(!showDetail)}
            className="text-xs text-gray-500 mt-2 inline-flex items-center gap-1"
          >
            {showDetail ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            {showDetail ? '閉じる' : '根拠を見る'}
          </button>

          {showDetail && (
            <div className="mt-2 space-y-2">
              <div className="text-xs text-gray-600 italic">なぜ：{insight.rationale}</div>
              <div className="space-y-1 bg-gray-50 p-2 rounded text-xs">
                {insight.evidence.map((ev, i) => (
                  <div key={i} className="border-l-2 border-gray-300 pl-2">
                    <div className="text-gray-400">{ev.date?.slice(0, 10)}</div>
                    <div className="text-gray-700">{ev.excerpt}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-3 flex gap-2 flex-wrap">
            {insight.status !== 'checking' && (
              <button
                onClick={() => onStatusChange('checking')}
                className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-700 rounded text-xs"
              >
                検証中にする
              </button>
            )}
            {insight.status !== 'approved' && (
              <button
                onClick={() => onStatusChange('approved')}
                className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-50 text-emerald-700 rounded text-xs"
              >
                <Check size={12} /> 承認
              </button>
            )}
            <button
              onClick={onRemove}
              className="inline-flex items-center gap-1 px-2 py-1 bg-rose-50 text-rose-700 rounded text-xs"
            >
              <X size={12} /> 却下
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
