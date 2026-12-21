'use client';

import React, { useState } from 'react';
import { InterestMapData, JournalEntry, InterestNode } from '@/types';
import { extractInterests } from '@/lib/aiService';
import { Sparkles, Plus, X, Compass } from 'lucide-react';

interface Props {
  entries: JournalEntry[];
  data: InterestMapData;
  onUpdate: (d: InterestMapData) => void;
}

export const InterestMap: React.FC<Props> = ({ entries, data, onUpdate }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [futureInput, setFutureInput] = useState('');

  const handleExtract = async () => {
    const totalChars = entries.reduce((sum, e) => sum + e.content.length, 0);
    if (entries.length === 0 || totalChars < 500) {
      setError('記録の情報が足りません。日記を書くか、過去の記録をインポートしてから再度お試しください。');
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const res = await extractInterests(entries);
      if (!res.nodes || res.nodes.length === 0) {
        setError('興味関心を抽出できませんでした。');
        setIsLoading(false);
        return;
      }
      const nodes: InterestNode[] = res.nodes.map((n, idx) => ({
        id: `in_${Date.now()}_${idx}`,
        name: n.name,
        firstMentioned: n.firstMentioned,
        lastMentioned: n.lastMentioned,
        mentionCount: n.mentionCount,
        relatedEntryIds: n.relatedEntryIds || [],
        status: n.status,
        category: n.category,
      }));

      const connections = (res.connections || []).map((c) => {
        const fromNode = nodes.find((n) => n.name === c.from);
        const toNode = nodes.find((n) => n.name === c.to);
        if (!fromNode || !toNode) return null;
        return { fromId: fromNode.id, toId: toNode.id, reason: c.reason };
      }).filter((x): x is { fromId: string; toId: string; reason: string } => x !== null);

      onUpdate({
        ...data,
        nodes,
        connections,
        lastGeneratedAt: new Date().toISOString(),
      });
    } catch (e) {
      console.error(e);
      setError('分析に失敗しました。');
    } finally {
      setIsLoading(false);
    }
  };

  const addFuture = () => {
    const t = futureInput.trim();
    if (!t) return;
    onUpdate({ ...data, futureThemes: [...(data.futureThemes || []), t] });
    setFutureInput('');
  };

  const removeFuture = (idx: number) => {
    onUpdate({
      ...data,
      futureThemes: (data.futureThemes || []).filter((_, i) => i !== idx),
    });
  };

  const removeNode = (id: string) => {
    onUpdate({
      ...data,
      nodes: data.nodes.filter((n) => n.id !== id),
      connections: (data.connections || []).filter((c) => c.fromId !== id && c.toId !== id),
    });
  };

  const active = data.nodes.filter((n) => n.status === 'active');
  const dormant = data.nodes.filter((n) => n.status === 'dormant');
  const past = data.nodes.filter((n) => n.status === 'past');

  return (
    <div className="space-y-6 pb-32">
      <div className="bg-gradient-to-br from-amber-50 to-indigo-50 rounded-2xl p-6">
        <h2 className="text-xl font-bold text-navy-900 mb-2">INTEREST MAP</h2>
        <p className="text-sm text-gray-600 leading-relaxed">
          あなたの興味関心が、どこから始まり、どこへ広がっているか。
        </p>
        <button
          onClick={handleExtract}
          disabled={isLoading || entries.length === 0}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white rounded-lg text-sm font-medium disabled:opacity-50"
        >
          <Sparkles size={14} />
          {isLoading ? '抽出中…' : '興味関心を抽出'}
        </button>
        {error && <div className="mt-3 text-sm text-rose-700 bg-rose-50 p-3 rounded-lg">{error}</div>}
      </div>

      {active.length > 0 && (
        <NodeSection title="いま夢中なもの" nodes={active} badgeCls="bg-emerald-100 text-emerald-700" onRemove={removeNode} />
      )}
      {dormant.length > 0 && (
        <NodeSection title="最近触れていないもの" nodes={dormant} badgeCls="bg-amber-100 text-amber-700" onRemove={removeNode} />
      )}
      {past.length > 0 && (
        <NodeSection title="かつて夢中だったもの" nodes={past} badgeCls="bg-gray-200 text-gray-600" onRemove={removeNode} />
      )}

      {(data.connections?.length ?? 0) > 0 && (
        <div>
          <div className="text-sm font-semibold text-navy-900 mb-2">つながり</div>
          <div className="space-y-1 text-xs text-gray-700">
            {data.connections!.map((c, i) => {
              const from = data.nodes.find((n) => n.id === c.fromId);
              const to = data.nodes.find((n) => n.id === c.toId);
              if (!from || !to) return null;
              return (
                <div key={i} className="bg-white rounded p-2 border border-gray-100">
                  <span className="font-medium">{from.name}</span> ↔ <span className="font-medium">{to.name}</span>
                  <div className="text-gray-500 text-[10px]">{c.reason}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-100 p-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-navy-900 mb-2">
          <Compass size={14} /> これから探究したいテーマ
        </div>
        <div className="flex gap-2 mb-3">
          <input
            type="text"
            value={futureInput}
            onChange={(e) => setFutureInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addFuture()}
            placeholder="例: 進化心理学"
            className="flex-1 p-2 border border-gray-200 rounded text-sm"
          />
          <button onClick={addFuture} className="px-3 bg-navy-900 text-white rounded text-xs">
            <Plus size={14} />
          </button>
        </div>
        <div className="flex flex-wrap gap-1">
          {(data.futureThemes || []).map((t, i) => (
            <span key={i} className="text-xs bg-indigo-50 text-indigo-700 px-2 py-1 rounded inline-flex items-center gap-1">
              {t}
              <button onClick={() => removeFuture(i)} className="opacity-50 hover:opacity-100">
                <X size={10} />
              </button>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

function NodeSection({
  title, nodes, badgeCls, onRemove,
}: { title: string; nodes: InterestNode[]; badgeCls: string; onRemove: (id: string) => void }) {
  return (
    <div>
      <div className="text-sm font-semibold text-navy-900 mb-2">{title}</div>
      <div className="flex flex-wrap gap-2">
        {nodes.map((n) => (
          <div key={n.id} className={`px-3 py-1.5 rounded-lg text-xs ${badgeCls} inline-flex items-center gap-2`}>
            <span className="font-medium">{n.name}</span>
            <span className="text-[9px] opacity-70">×{n.mentionCount}</span>
            <button onClick={() => onRemove(n.id)} className="opacity-50 hover:opacity-100">
              <X size={10} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
