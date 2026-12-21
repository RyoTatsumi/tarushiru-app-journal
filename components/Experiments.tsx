'use client';

import React, { useState } from 'react';
import { Experiment, JournalEntry, ExperimentStatus } from '@/types';
import { reflectExperiment } from '@/lib/aiService';
import { Plus, Play, Check, X, Trash2, Sparkles, FlaskConical, ChevronDown, ChevronUp } from 'lucide-react';

interface Props {
  experiments: Experiment[];
  entries: JournalEntry[];
  onUpdate: (exps: Experiment[]) => void;
}

const BLANK: Experiment = {
  id: '', name: '', purpose: '', hypothesis: '',
  startDate: new Date().toISOString().slice(0, 10),
  actions: [], metrics: [], status: 'draft',
  createdAt: '', updatedAt: '',
};

export const Experiments: React.FC<Props> = ({ experiments, entries, onUpdate }) => {
  const [isCreating, setIsCreating] = useState(false);
  const [draft, setDraft] = useState<Experiment>({ ...BLANK });
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [actionInput, setActionInput] = useState('');
  const [metricInput, setMetricInput] = useState('');

  const create = () => {
    if (!draft.name || !draft.hypothesis) return;
    const now = new Date().toISOString();
    const newExp: Experiment = {
      ...draft,
      id: `exp_${Date.now()}`,
      status: 'running',
      createdAt: now,
      updatedAt: now,
    };
    onUpdate([newExp, ...experiments]);
    setDraft({ ...BLANK });
    setIsCreating(false);
    setActionInput('');
    setMetricInput('');
  };

  const updateExp = (id: string, patch: Partial<Experiment>) => {
    const now = new Date().toISOString();
    onUpdate(experiments.map((e) => (e.id === id ? { ...e, ...patch, updatedAt: now } : e)));
  };

  const removeExp = (id: string) => onUpdate(experiments.filter((e) => e.id !== id));

  const requestReflection = async (exp: Experiment) => {
    const linked = entries.filter(
      (e) => e.date >= exp.startDate && (!exp.endDate || e.date <= exp.endDate),
    );
    if (linked.length < 3) {
      alert('期間内の日記が3件以上必要です');
      return;
    }
    updateExp(exp.id, { status: 'completed', endDate: new Date().toISOString().slice(0, 10) });
    const result = await reflectExperiment(exp, linked);
    updateExp(exp.id, {
      outcome: result.outcome,
      aiReflection: result.reflection,
      nextExperiments: result.nextSteps,
      entryIds: linked.map((l) => l.id),
    });
  };

  return (
    <div className="space-y-6 pb-32">
      <div className="bg-gradient-to-br from-emerald-50 to-indigo-50 rounded-2xl p-6">
        <h2 className="text-xl font-bold text-navy-900 mb-2">MY EXPERIMENTS</h2>
        <p className="text-sm text-gray-600 leading-relaxed">
          自己理解から仮説を立て、自分の人生で検証する。<br />
          小さく試して、結果を日記から読み解き、次を変える。
        </p>
        <button
          onClick={() => setIsCreating(!isCreating)}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white rounded-lg text-sm font-medium"
        >
          <Plus size={16} /> 新しい実験
        </button>
      </div>

      {isCreating && (
        <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
          <input type="text" placeholder="実験名（例: 朝散歩を2週間）" value={draft.name}
                 onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                 className="w-full p-2 border border-gray-200 rounded text-sm" />
          <textarea placeholder="目的" value={draft.purpose}
                    onChange={(e) => setDraft({ ...draft, purpose: e.target.value })}
                    rows={2} className="w-full p-2 border border-gray-200 rounded text-sm" />
          <textarea placeholder="仮説（例: 朝の散歩をすると日中の集中力が高まる）" value={draft.hypothesis}
                    onChange={(e) => setDraft({ ...draft, hypothesis: e.target.value })}
                    rows={2} className="w-full p-2 border border-gray-200 rounded text-sm" />
          <div className="flex gap-2">
            <div className="flex-1">
              <div className="text-xs text-gray-500 mb-1">開始日</div>
              <input type="date" value={draft.startDate}
                     onChange={(e) => setDraft({ ...draft, startDate: e.target.value })}
                     className="w-full p-2 border border-gray-200 rounded text-sm" />
            </div>
            <div className="flex-1">
              <div className="text-xs text-gray-500 mb-1">終了予定</div>
              <input type="date" value={draft.endDate || ''}
                     onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
                     className="w-full p-2 border border-gray-200 rounded text-sm" />
            </div>
          </div>
          <div>
            <div className="text-xs text-gray-500 mb-1">実施する行動</div>
            <div className="flex gap-2">
              <input type="text" value={actionInput} onChange={(e) => setActionInput(e.target.value)}
                     placeholder="例: 毎朝30分の散歩"
                     className="flex-1 p-2 border border-gray-200 rounded text-sm" />
              <button onClick={() => { if (actionInput.trim()) { setDraft({ ...draft, actions: [...draft.actions, actionInput.trim()] }); setActionInput(''); } }}
                      className="px-3 bg-navy-900 text-white rounded text-xs">追加</button>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {draft.actions.map((a, i) => (
                <span key={i} className="text-[11px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded">
                  {a}
                  <button onClick={() => setDraft({ ...draft, actions: draft.actions.filter((_, j) => j !== i) })} className="ml-1">×</button>
                </span>
              ))}
            </div>
          </div>
          <div>
            <div className="text-xs text-gray-500 mb-1">観察する指標</div>
            <div className="flex gap-2">
              <input type="text" value={metricInput} onChange={(e) => setMetricInput(e.target.value)}
                     placeholder="例: 集中力、気分、睡眠"
                     className="flex-1 p-2 border border-gray-200 rounded text-sm" />
              <button onClick={() => { if (metricInput.trim()) { setDraft({ ...draft, metrics: [...draft.metrics, metricInput.trim()] }); setMetricInput(''); } }}
                      className="px-3 bg-navy-900 text-white rounded text-xs">追加</button>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {draft.metrics.map((m, i) => (
                <span key={i} className="text-[11px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded">
                  {m}
                  <button onClick={() => setDraft({ ...draft, metrics: draft.metrics.filter((_, j) => j !== i) })} className="ml-1">×</button>
                </span>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={create} className="px-3 py-1 bg-navy-900 text-white rounded text-xs">実験を開始</button>
            <button onClick={() => setIsCreating(false)} className="px-3 py-1 bg-gray-100 text-gray-700 rounded text-xs">キャンセル</button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {experiments.length === 0 && !isCreating && (
          <div className="text-center py-8 text-gray-400 text-sm">まだ実験がありません。</div>
        )}
        {experiments.map((exp) => {
          const expanded = expandedId === exp.id;
          const badge = statusBadge(exp.status);
          return (
            <div key={exp.id} className="bg-white rounded-xl border border-gray-100 overflow-hidden">
              <button onClick={() => setExpandedId(expanded ? null : exp.id)} className="w-full p-3 text-left">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <FlaskConical size={14} className="text-indigo-500" />
                      <span className={`text-[10px] px-2 py-0.5 rounded ${badge.cls}`}>{badge.text}</span>
                      <span className="text-[10px] text-gray-400">{exp.startDate}{exp.endDate ? ` 〜 ${exp.endDate}` : ''}</span>
                    </div>
                    <div className="text-sm font-semibold text-navy-900 truncate">{exp.name}</div>
                    <div className="text-xs text-gray-500 mt-0.5 truncate">{exp.hypothesis}</div>
                  </div>
                  {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </div>
              </button>

              {expanded && (
                <div className="p-3 border-t border-gray-100 space-y-3 text-xs">
                  {exp.purpose && <div><span className="text-gray-500">目的:</span> {exp.purpose}</div>}
                  {exp.actions.length > 0 && <div><span className="text-gray-500">行動:</span> {exp.actions.join('、')}</div>}
                  {exp.metrics.length > 0 && <div><span className="text-gray-500">指標:</span> {exp.metrics.join('、')}</div>}

                  {exp.outcome && (
                    <div className="bg-emerald-50 p-2 rounded">
                      <div className="text-emerald-700 font-semibold mb-1">結果</div>
                      <div>{exp.outcome}</div>
                    </div>
                  )}
                  {exp.aiReflection && (
                    <div className="bg-indigo-50 p-2 rounded">
                      <div className="text-indigo-700 font-semibold mb-1">AIの振り返り</div>
                      <div>{exp.aiReflection}</div>
                    </div>
                  )}
                  {exp.nextExperiments && exp.nextExperiments.length > 0 && (
                    <div className="bg-amber-50 p-2 rounded">
                      <div className="text-amber-700 font-semibold mb-1">次に試したい</div>
                      <ul className="list-disc list-inside">
                        {exp.nextExperiments.map((n, i) => <li key={i}>{n}</li>)}
                      </ul>
                    </div>
                  )}

                  <div className="flex gap-2 pt-1">
                    {exp.status === 'running' && (
                      <button onClick={() => requestReflection(exp)} className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-50 text-emerald-700 rounded">
                        <Sparkles size={12} /> 結果をAIに振り返らせる
                      </button>
                    )}
                    {exp.status === 'draft' && (
                      <button onClick={() => updateExp(exp.id, { status: 'running' })} className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-700 rounded">
                        <Play size={12} /> 開始
                      </button>
                    )}
                    <button onClick={() => removeExp(exp.id)} className="inline-flex items-center gap-1 px-2 py-1 bg-rose-50 text-rose-700 rounded ml-auto">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

function statusBadge(s: ExperimentStatus) {
  switch (s) {
    case 'running': return { text: '実行中', cls: 'bg-blue-100 text-blue-700' };
    case 'completed': return { text: '完了', cls: 'bg-emerald-100 text-emerald-700' };
    case 'cancelled': return { text: '中止', cls: 'bg-gray-200 text-gray-600' };
    default: return { text: '下書き', cls: 'bg-amber-100 text-amber-700' };
  }
}
