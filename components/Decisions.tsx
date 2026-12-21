'use client';

import React, { useState } from 'react';
import { Decision } from '@/types';
import { Plus, Trash2, ChevronDown, ChevronUp, GitBranch, Clock } from 'lucide-react';

interface Props {
  decisions: Decision[];
  onUpdate: (d: Decision[]) => void;
}

export const Decisions: React.FC<Props> = ({ decisions, onUpdate }) => {
  const [isAdding, setIsAdding] = useState(false);
  const [draft, setDraft] = useState<Omit<Decision, 'id' | 'createdAt' | 'updatedAt'>>({
    date: new Date().toISOString().slice(0, 10),
    situation: '', options: [], chosen: '', reason: '', expectedOutcome: '',
  });
  const [optionInput, setOptionInput] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const add = () => {
    if (!draft.chosen.trim() || !draft.reason.trim()) return;
    const now = new Date().toISOString();
    const reviewAt = new Date(draft.date);
    reviewAt.setMonth(reviewAt.getMonth() + 3);
    const d: Decision = {
      ...draft,
      id: `dec_${Date.now()}`,
      createdAt: now,
      updatedAt: now,
      reviewReminderAt: reviewAt.toISOString().slice(0, 10),
    };
    onUpdate([d, ...decisions]);
    setDraft({ date: new Date().toISOString().slice(0, 10), situation: '', options: [], chosen: '', reason: '', expectedOutcome: '' });
    setOptionInput('');
    setIsAdding(false);
  };

  const updateDecision = (id: string, patch: Partial<Decision>) => {
    const now = new Date().toISOString();
    onUpdate(decisions.map((d) => (d.id === id ? { ...d, ...patch, updatedAt: now } : d)));
  };

  const removeDecision = (id: string) => onUpdate(decisions.filter((d) => d.id !== id));

  const today = new Date().toISOString().slice(0, 10);
  const dueForReview = decisions.filter((d) => d.reviewReminderAt && d.reviewReminderAt <= today && !d.actualOutcome);

  return (
    <div className="space-y-6 pb-32">
      <div className="bg-gradient-to-br from-indigo-50 to-rose-50 rounded-2xl p-6">
        <h2 className="text-xl font-bold text-navy-900 mb-2">DECISIONS</h2>
        <p className="text-sm text-gray-600 leading-relaxed">
          重要な意思決定を記録して、後から振り返る。<br />
          あなたの判断の癖が、見えてきます。
        </p>
        <button onClick={() => setIsAdding(!isAdding)}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white rounded-lg text-sm font-medium">
          <Plus size={14} /> 意思決定を記録
        </button>
      </div>

      {dueForReview.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
          <div className="text-sm font-semibold text-amber-800 mb-1">振り返りの時期です</div>
          <div className="text-xs text-amber-700">
            {dueForReview.length}件の意思決定が3ヶ月以上経過しました。実際どうだったか記録してみましょう。
          </div>
        </div>
      )}

      {isAdding && (
        <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
          <input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                 className="w-full p-2 border border-gray-200 rounded text-sm" />
          <textarea placeholder="当時の状況" value={draft.situation}
                    onChange={(e) => setDraft({ ...draft, situation: e.target.value })}
                    rows={2} className="w-full p-2 border border-gray-200 rounded text-sm" />
          <div>
            <div className="text-xs text-gray-500 mb-1">選択肢</div>
            <div className="flex gap-2">
              <input type="text" value={optionInput} onChange={(e) => setOptionInput(e.target.value)}
                     className="flex-1 p-2 border border-gray-200 rounded text-sm" />
              <button onClick={() => { if (optionInput.trim()) { setDraft({ ...draft, options: [...draft.options, optionInput.trim()] }); setOptionInput(''); } }}
                      className="px-3 bg-navy-900 text-white rounded text-xs">追加</button>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {draft.options.map((o, i) => (
                <span key={i} className="text-[11px] bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                  {o}<button onClick={() => setDraft({ ...draft, options: draft.options.filter((_, j) => j !== i) })} className="ml-1">×</button>
                </span>
              ))}
            </div>
          </div>
          <input type="text" placeholder="選んだもの" value={draft.chosen}
                 onChange={(e) => setDraft({ ...draft, chosen: e.target.value })}
                 className="w-full p-2 border border-gray-200 rounded text-sm" />
          <textarea placeholder="判断した理由" value={draft.reason}
                    onChange={(e) => setDraft({ ...draft, reason: e.target.value })}
                    rows={2} className="w-full p-2 border border-gray-200 rounded text-sm" />
          <textarea placeholder="期待していた結果" value={draft.expectedOutcome}
                    onChange={(e) => setDraft({ ...draft, expectedOutcome: e.target.value })}
                    rows={2} className="w-full p-2 border border-gray-200 rounded text-sm" />
          <div className="flex gap-2">
            <button onClick={add} className="px-3 py-1 bg-navy-900 text-white rounded text-xs">記録</button>
            <button onClick={() => setIsAdding(false)} className="px-3 py-1 bg-gray-100 text-gray-700 rounded text-xs">キャンセル</button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {decisions.length === 0 && !isAdding && (
          <div className="text-center text-gray-400 text-sm py-8">まだ記録がありません。</div>
        )}
        {decisions.map((d) => {
          const expanded = expandedId === d.id;
          const dueSoon = d.reviewReminderAt && d.reviewReminderAt <= today && !d.actualOutcome;
          return (
            <div key={d.id} className={`bg-white rounded-xl border p-3 ${dueSoon ? 'border-amber-300' : 'border-gray-100'}`}>
              <button onClick={() => setExpandedId(expanded ? null : d.id)} className="w-full text-left">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <GitBranch size={12} className="text-indigo-500" />
                      <span className="text-[10px] text-gray-500">{d.date}</span>
                      {dueSoon && <span className="text-[9px] bg-amber-100 text-amber-700 px-1 rounded inline-flex items-center gap-0.5"><Clock size={9} />振り返り時期</span>}
                    </div>
                    <div className="text-sm font-semibold text-navy-900 truncate">{d.chosen}</div>
                  </div>
                  {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </div>
              </button>

              {expanded && (
                <div className="mt-3 pt-3 border-t border-gray-100 space-y-2 text-xs">
                  {d.situation && <div><span className="text-gray-500">状況:</span> {d.situation}</div>}
                  {d.options.length > 0 && <div><span className="text-gray-500">選択肢:</span> {d.options.join(' / ')}</div>}
                  <div><span className="text-gray-500">判断理由:</span> {d.reason}</div>
                  <div><span className="text-gray-500">期待:</span> {d.expectedOutcome}</div>

                  <div className="pt-2">
                    <div className="text-gray-500 mb-1">実際の結果</div>
                    <textarea value={d.actualOutcome || ''}
                              onChange={(e) => updateDecision(d.id, { actualOutcome: e.target.value })}
                              placeholder="実際にどうなったか..."
                              rows={2} className="w-full p-2 border border-gray-200 rounded text-xs" />
                  </div>
                  <div>
                    <div className="text-gray-500 mb-1">振り返り</div>
                    <textarea value={d.reflection || ''}
                              onChange={(e) => updateDecision(d.id, { reflection: e.target.value })}
                              placeholder="後から思うこと..."
                              rows={2} className="w-full p-2 border border-gray-200 rounded text-xs" />
                  </div>
                  <div>
                    <div className="text-gray-500 mb-1">得た学び</div>
                    <input type="text" value={d.lesson || ''}
                           onChange={(e) => updateDecision(d.id, { lesson: e.target.value })}
                           className="w-full p-2 border border-gray-200 rounded text-xs" />
                  </div>
                  <button onClick={() => removeDecision(d.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 bg-rose-50 text-rose-700 rounded text-xs">
                    <Trash2 size={10} /> 削除
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
