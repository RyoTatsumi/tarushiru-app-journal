'use client';

import React, { useMemo, useState } from 'react';
import { JournalEntry, UserProfile } from '@/types';
import { compareEvolution } from '@/lib/aiService';
import { Sparkles, ArrowRight, Shield, TrendingUp } from 'lucide-react';

interface Props {
  entries: JournalEntry[];
  profile: UserProfile | null;
}

interface ComparisonResult {
  changes: Array<{ aspect: string; before: string; after: string; evidence?: string }>;
  invariants: Array<{ aspect: string; content: string }>;
  narrative?: string;
}

export const Evolution: React.FC<Props> = ({ entries }) => {
  const [preset, setPreset] = useState<'1year' | '6months' | '3months' | 'custom'>('1year');
  const [customA, setCustomA] = useState({ from: '', to: '' });
  const [customB, setCustomB] = useState({ from: '', to: '' });
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const periods = useMemo(() => {
    const now = new Date();
    const toYmd = (d: Date) => d.toISOString().slice(0, 10);
    if (preset === 'custom') {
      return {
        periodA: { from: customA.from, to: customA.to, label: `${customA.from} 〜 ${customA.to}` },
        periodB: { from: customB.from, to: customB.to, label: `${customB.from} 〜 ${customB.to}` },
      };
    }
    const months = preset === '1year' ? 12 : preset === '6months' ? 6 : 3;
    const prevEnd = new Date(now); prevEnd.setMonth(prevEnd.getMonth() - months);
    const prevStart = new Date(prevEnd); prevStart.setMonth(prevStart.getMonth() - months);
    return {
      periodA: { from: toYmd(prevStart), to: toYmd(prevEnd), label: `${months}ヶ月前の${months}ヶ月間` },
      periodB: { from: toYmd(prevEnd), to: toYmd(now), label: `直近${months}ヶ月間` },
    };
  }, [preset, customA, customB]);

  const handleCompare = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await compareEvolution(entries, periods.periodA, periods.periodB);
      if (!res.changes.length && !res.invariants.length) {
        setError('比較するのに十分な日記がありません。');
      }
      setResult(res);
    } catch (e) {
      console.error(e);
      setError('分析に失敗しました。');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-32">
      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl p-6">
        <h2 className="text-xl font-bold text-navy-900 mb-2">MY EVOLUTION</h2>
        <p className="text-sm text-gray-600 leading-relaxed">
          期間を比較して、あなた自身の変化と、ずっと大切にしているものを見つめます。
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {([['1year', '1年前と今'], ['6months', '半年ごと'], ['3months', '四半期ごと'], ['custom', 'カスタム']] as const).map(([k, l]) => (
          <button
            key={k}
            onClick={() => setPreset(k)}
            className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap ${
              preset === k ? 'bg-navy-900 text-white' : 'bg-gray-100 text-gray-600'
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      {preset === 'custom' && (
        <div className="space-y-2 bg-white rounded-xl border border-gray-100 p-3">
          <div className="text-xs text-gray-500">期間A（過去側）</div>
          <div className="flex gap-2">
            <input type="date" value={customA.from} onChange={(e) => setCustomA({ ...customA, from: e.target.value })} className="flex-1 p-2 border border-gray-200 rounded text-sm" />
            <input type="date" value={customA.to} onChange={(e) => setCustomA({ ...customA, to: e.target.value })} className="flex-1 p-2 border border-gray-200 rounded text-sm" />
          </div>
          <div className="text-xs text-gray-500">期間B（現在側）</div>
          <div className="flex gap-2">
            <input type="date" value={customB.from} onChange={(e) => setCustomB({ ...customB, from: e.target.value })} className="flex-1 p-2 border border-gray-200 rounded text-sm" />
            <input type="date" value={customB.to} onChange={(e) => setCustomB({ ...customB, to: e.target.value })} className="flex-1 p-2 border border-gray-200 rounded text-sm" />
          </div>
        </div>
      )}

      <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded">
        比較: <span className="font-medium">{periods.periodA.label}</span> → <span className="font-medium">{periods.periodB.label}</span>
      </div>

      <button
        onClick={handleCompare}
        disabled={isLoading}
        className="w-full py-3 bg-navy-900 text-white rounded-lg text-sm font-medium disabled:opacity-50 inline-flex items-center justify-center gap-2"
      >
        <Sparkles size={16} />
        {isLoading ? '比較中…' : '変化を見つめる'}
      </button>

      {error && <div className="text-sm text-rose-700 bg-rose-50 p-3 rounded">{error}</div>}

      {result && (
        <div className="space-y-6">
          {result.narrative && (
            <div className="bg-white rounded-xl border border-gray-100 p-4">
              <div className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{result.narrative}</div>
            </div>
          )}

          {result.changes.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3 text-sm font-semibold text-navy-900">
                <TrendingUp size={16} /> 変わったこと
              </div>
              <div className="space-y-2">
                {result.changes.map((c, i) => (
                  <div key={i} className="bg-white rounded-xl border border-gray-100 p-3">
                    <div className="text-xs font-semibold text-indigo-700 mb-1">{c.aspect}</div>
                    <div className="flex items-center gap-2 text-sm text-gray-700">
                      <span className="flex-1 bg-gray-50 p-2 rounded">{c.before}</span>
                      <ArrowRight size={14} className="text-gray-400 shrink-0" />
                      <span className="flex-1 bg-indigo-50 p-2 rounded">{c.after}</span>
                    </div>
                    {c.evidence && <div className="mt-1 text-[10px] text-gray-500 italic">{c.evidence}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.invariants.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3 text-sm font-semibold text-navy-900">
                <Shield size={16} /> 変わらずに大切なこと
              </div>
              <div className="space-y-2">
                {result.invariants.map((inv, i) => (
                  <div key={i} className="bg-white rounded-xl border border-gray-100 p-3">
                    <div className="text-xs font-semibold text-emerald-700 mb-1">{inv.aspect}</div>
                    <div className="text-sm text-gray-700">{inv.content}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
