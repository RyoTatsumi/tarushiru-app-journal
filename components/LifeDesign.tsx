'use client';

import React, { useMemo, useState } from 'react';
import { LifeDesignItem, LifeDesignTheme } from '@/types';
import { Plus, Trash2, Edit3, ChevronDown, ChevronUp, Heart } from 'lucide-react';

interface Props {
  items: LifeDesignItem[];
  onUpdate: (items: LifeDesignItem[]) => void;
}

const THEME_LABEL: Record<LifeDesignTheme, string> = {
  work: '仕事',
  health: '健康',
  relationships: '人間関係',
  learning: '学習',
  finance: '資産',
  experience: '体験',
  contribution: '貢献',
  other: 'その他',
};

const STATUS_LABEL = {
  imagined: '思い描く',
  planning: '計画中',
  in_progress: '進行中',
  achieved: '達成',
  released: '手放す',
} as const;

export const LifeDesign: React.FC<Props> = ({ items, onUpdate }) => {
  const [filter, setFilter] = useState<LifeDesignTheme | 'all'>('all');
  const [isAdding, setIsAdding] = useState(false);
  const [draft, setDraft] = useState<Omit<LifeDesignItem, 'id' | 'createdAt' | 'updatedAt'>>({
    theme: 'experience', content: '', why: '', status: 'imagined', targetDate: '',
  });
  const [editingId, setEditingId] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const map = new Map<LifeDesignTheme, LifeDesignItem[]>();
    for (const item of items) {
      const list = map.get(item.theme) || [];
      list.push(item);
      map.set(item.theme, list);
    }
    return map;
  }, [items]);

  const filtered = filter === 'all' ? items : items.filter((i) => i.theme === filter);

  const addItem = () => {
    if (!draft.content.trim()) return;
    const now = new Date().toISOString();
    const newItem: LifeDesignItem = { ...draft, id: `ld_${Date.now()}`, createdAt: now, updatedAt: now };
    onUpdate([...items, newItem]);
    setDraft({ theme: 'experience', content: '', why: '', status: 'imagined', targetDate: '' });
    setIsAdding(false);
  };

  const updateItem = (id: string, patch: Partial<LifeDesignItem>) => {
    const now = new Date().toISOString();
    onUpdate(
      items.map((i) => {
        if (i.id !== id) return i;
        const history = i.changeHistory || [];
        if (patch.content && patch.content !== i.content) {
          history.push({ date: now, content: i.content, reason: 'updated' });
        }
        return { ...i, ...patch, updatedAt: now, changeHistory: history };
      }),
    );
  };

  const removeItem = (id: string) => onUpdate(items.filter((i) => i.id !== id));

  return (
    <div className="space-y-6 pb-32">
      <div className="bg-gradient-to-br from-rose-50 to-amber-50 rounded-2xl p-6">
        <h2 className="text-xl font-bold text-navy-900 mb-2">LIFE DESIGN</h2>
        <p className="text-sm text-gray-600 leading-relaxed">
          自己理解に基づいて、これからの人生を考える場所。<br />
          達成だけでなく、目標が「変わること」「手放すこと」も記録できます。
        </p>
        <button
          onClick={() => setIsAdding(!isAdding)}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white rounded-lg text-sm font-medium"
        >
          <Plus size={14} /> 追加
        </button>
      </div>

      {isAdding && (
        <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
          <select value={draft.theme} onChange={(e) => setDraft({ ...draft, theme: e.target.value as LifeDesignTheme })}
                  className="w-full p-2 border border-gray-200 rounded text-sm">
            {Object.entries(THEME_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <textarea placeholder="やりたいこと・経験したいこと" value={draft.content}
                    onChange={(e) => setDraft({ ...draft, content: e.target.value })}
                    rows={2} className="w-full p-2 border border-gray-200 rounded text-sm" />
          <textarea placeholder="なぜ（任意）" value={draft.why}
                    onChange={(e) => setDraft({ ...draft, why: e.target.value })}
                    rows={2} className="w-full p-2 border border-gray-200 rounded text-sm" />
          <input type="date" value={draft.targetDate} onChange={(e) => setDraft({ ...draft, targetDate: e.target.value })}
                 className="w-full p-2 border border-gray-200 rounded text-sm" />
          <div className="flex gap-2">
            <button onClick={addItem} className="px-3 py-1 bg-navy-900 text-white rounded text-xs">追加</button>
            <button onClick={() => setIsAdding(false)} className="px-3 py-1 bg-gray-100 text-gray-700 rounded text-xs">キャンセル</button>
          </div>
        </div>
      )}

      <div className="flex gap-2 overflow-x-auto pb-1">
        <button onClick={() => setFilter('all')}
                className={`px-3 py-1 rounded-full text-xs whitespace-nowrap ${filter === 'all' ? 'bg-navy-900 text-white' : 'bg-gray-100 text-gray-600'}`}>
          すべて ({items.length})
        </button>
        {(Object.keys(THEME_LABEL) as LifeDesignTheme[]).map((t) => {
          const c = grouped.get(t)?.length ?? 0;
          if (c === 0) return null;
          return (
            <button key={t} onClick={() => setFilter(t)}
                    className={`px-3 py-1 rounded-full text-xs whitespace-nowrap ${filter === t ? 'bg-navy-900 text-white' : 'bg-gray-100 text-gray-600'}`}>
              {THEME_LABEL[t]} ({c})
            </button>
          );
        })}
      </div>

      <div className="space-y-2">
        {filtered.length === 0 && <div className="text-center text-gray-400 text-sm py-8">まだ何も記されていません。</div>}
        {filtered.map((item) => (
          <LifeDesignCard
            key={item.id}
            item={item}
            isEditing={editingId === item.id}
            onStartEdit={() => setEditingId(item.id)}
            onFinishEdit={() => setEditingId(null)}
            onUpdate={(patch) => updateItem(item.id, patch)}
            onRemove={() => removeItem(item.id)}
          />
        ))}
      </div>
    </div>
  );
};

function LifeDesignCard({ item, isEditing, onStartEdit, onFinishEdit, onUpdate, onRemove }: {
  item: LifeDesignItem;
  isEditing: boolean;
  onStartEdit: () => void;
  onFinishEdit: () => void;
  onUpdate: (patch: Partial<LifeDesignItem>) => void;
  onRemove: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [editContent, setEditContent] = useState(item.content);

  const save = () => {
    onUpdate({ content: editContent.trim() });
    onFinishEdit();
  };

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-3">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-[10px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded">{THEME_LABEL[item.theme]}</span>
            <select value={item.status}
                    onChange={(e) => onUpdate({ status: e.target.value as LifeDesignItem['status'] })}
                    className="text-[10px] bg-white border border-gray-200 rounded px-1 py-0.5">
              {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            {item.targetDate && <span className="text-[10px] text-gray-400">目安: {item.targetDate}</span>}
          </div>
          {isEditing ? (
            <textarea value={editContent} onChange={(e) => setEditContent(e.target.value)}
                      rows={2} className="w-full p-2 border border-gray-200 rounded text-sm" />
          ) : (
            <div className="text-sm text-gray-800">{item.content}</div>
          )}
          {item.why && !isEditing && (
            <div className="text-xs text-gray-500 italic mt-1">
              <Heart size={10} className="inline mr-1" />{item.why}
            </div>
          )}
          {(item.changeHistory?.length ?? 0) > 0 && !isEditing && (
            <button onClick={() => setExpanded(!expanded)} className="text-[10px] text-gray-400 mt-1 inline-flex items-center gap-1">
              {expanded ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
              変化の記録 ({item.changeHistory!.length})
            </button>
          )}
          {expanded && item.changeHistory && (
            <div className="mt-1 text-[10px] text-gray-500 bg-gray-50 p-2 rounded space-y-1">
              {item.changeHistory.map((h, i) => (
                <div key={i}>
                  <span className="text-gray-400">{h.date.slice(0, 10)}:</span> {h.content}
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="flex gap-1 shrink-0">
          {isEditing ? (
            <>
              <button onClick={save} className="text-emerald-600 text-xs px-1">保存</button>
              <button onClick={onFinishEdit} className="text-gray-500 text-xs px-1">×</button>
            </>
          ) : (
            <>
              <button onClick={onStartEdit} className="text-blue-500 p-1"><Edit3 size={12} /></button>
              <button onClick={onRemove} className="text-rose-500 p-1"><Trash2 size={12} /></button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
