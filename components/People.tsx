'use client';

import React, { useMemo, useState } from 'react';
import { PersonProfile, JournalEntry } from '@/types';
import { Plus, Trash2, User as UserIcon, ChevronDown, ChevronUp, Heart, Edit3 } from 'lucide-react';

interface Props {
  people: PersonProfile[];
  entries: JournalEntry[];
  onUpdate: (p: PersonProfile[]) => void;
}

export const People: React.FC<Props> = ({ people, entries, onUpdate }) => {
  const [isAdding, setIsAdding] = useState(false);
  const [draft, setDraft] = useState({ name: '', relationship: '', description: '' });
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const add = () => {
    if (!draft.name.trim()) return;
    const now = new Date().toISOString();
    const linked = findLinkedEntries(entries, draft.name);
    const newP: PersonProfile = {
      id: `ps_${Date.now()}`,
      name: draft.name.trim(),
      relationship: draft.relationship.trim() || undefined,
      description: draft.description.trim() || undefined,
      entryIds: linked.map((e) => e.id),
      gratitudes: [],
      lessonsLearned: [],
      sharedMemories: [],
      createdAt: now, updatedAt: now,
    };
    onUpdate([newP, ...people]);
    setDraft({ name: '', relationship: '', description: '' });
    setIsAdding(false);
  };

  const updatePerson = (id: string, patch: Partial<PersonProfile>) => {
    const now = new Date().toISOString();
    onUpdate(people.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: now } : p)));
  };

  const removePerson = (id: string) => onUpdate(people.filter((p) => p.id !== id));

  const refreshLinked = (p: PersonProfile) => {
    const linked = findLinkedEntries(entries, p.name);
    updatePerson(p.id, { entryIds: linked.map((e) => e.id) });
  };

  return (
    <div className="space-y-6 pb-32">
      <div className="bg-gradient-to-br from-rose-50 to-indigo-50 rounded-2xl p-6">
        <h2 className="text-xl font-bold text-navy-900 mb-2">PEOPLE</h2>
        <p className="text-sm text-gray-600 leading-relaxed">
          大切な人との関わりを、記録として残す。<br />
          AIが人物を自動抽出することはしません。あなたが登録した人物のみ、日記と紐付けます。
        </p>
        <button onClick={() => setIsAdding(!isAdding)}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white rounded-lg text-sm font-medium">
          <Plus size={14} /> 人物を追加
        </button>
      </div>

      {isAdding && (
        <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
          <input type="text" placeholder="名前（イニシャルやニックネームでも可）" value={draft.name}
                 onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                 className="w-full p-2 border border-gray-200 rounded text-sm" />
          <input type="text" placeholder="関係性（例: 友人、妻、恩師）" value={draft.relationship}
                 onChange={(e) => setDraft({ ...draft, relationship: e.target.value })}
                 className="w-full p-2 border border-gray-200 rounded text-sm" />
          <textarea placeholder="その人について（任意）" value={draft.description}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                    rows={2} className="w-full p-2 border border-gray-200 rounded text-sm" />
          <div className="flex gap-2">
            <button onClick={add} className="px-3 py-1 bg-navy-900 text-white rounded text-xs">追加</button>
            <button onClick={() => setIsAdding(false)} className="px-3 py-1 bg-gray-100 text-gray-700 rounded text-xs">キャンセル</button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {people.length === 0 && !isAdding && (
          <div className="text-center text-gray-400 text-sm py-8">まだ人物が登録されていません。</div>
        )}
        {people.map((p) => (
          <PersonCard
            key={p.id}
            person={p}
            entries={entries}
            expanded={expandedId === p.id}
            onToggle={() => setExpandedId(expandedId === p.id ? null : p.id)}
            onUpdate={(patch) => updatePerson(p.id, patch)}
            onRemove={() => removePerson(p.id)}
            onRefresh={() => refreshLinked(p)}
          />
        ))}
      </div>
    </div>
  );
};

function PersonCard({ person, entries, expanded, onToggle, onUpdate, onRemove, onRefresh }: {
  person: PersonProfile;
  entries: JournalEntry[];
  expanded: boolean;
  onToggle: () => void;
  onUpdate: (patch: Partial<PersonProfile>) => void;
  onRemove: () => void;
  onRefresh: () => void;
}) {
  const [gratInput, setGratInput] = useState('');
  const [lessonInput, setLessonInput] = useState('');

  const linked = useMemo(
    () => entries.filter((e) => person.entryIds.includes(e.id)).sort((a, b) => b.date.localeCompare(a.date)),
    [entries, person.entryIds],
  );

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-3">
      <button onClick={onToggle} className="w-full text-left">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-2 flex-1 min-w-0">
            <UserIcon size={14} className="text-indigo-500 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-navy-900 truncate">
                {person.name} {person.relationship && <span className="text-xs text-gray-500 font-normal">({person.relationship})</span>}
              </div>
              {person.description && <div className="text-xs text-gray-500 truncate">{person.description}</div>}
              <div className="text-[10px] text-gray-400 mt-0.5">関連日記: {linked.length}件</div>
            </div>
          </div>
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </div>
      </button>

      {expanded && (
        <div className="mt-3 pt-3 border-t border-gray-100 space-y-3">
          <button onClick={onRefresh} className="text-xs text-indigo-600 inline-flex items-center gap-1">
            <Edit3 size={10} /> 関連日記を再検索
          </button>

          <div>
            <div className="text-xs font-semibold text-emerald-700 mb-1">感謝していること</div>
            <div className="flex gap-2 mb-2">
              <input type="text" value={gratInput} onChange={(e) => setGratInput(e.target.value)}
                     onKeyDown={(e) => { if (e.key === 'Enter' && gratInput.trim()) { onUpdate({ gratitudes: [...(person.gratitudes || []), gratInput.trim()] }); setGratInput(''); } }}
                     placeholder="例: いつも話を聞いてくれる"
                     className="flex-1 p-2 border border-gray-200 rounded text-xs" />
            </div>
            {(person.gratitudes || []).map((g, i) => (
              <div key={i} className="text-xs bg-emerald-50 p-1.5 rounded mb-1 flex justify-between">
                <span>・{g}</span>
                <button onClick={() => onUpdate({ gratitudes: (person.gratitudes || []).filter((_, j) => j !== i) })}>×</button>
              </div>
            ))}
          </div>

          <div>
            <div className="text-xs font-semibold text-indigo-700 mb-1">この人から学んだこと</div>
            <div className="flex gap-2 mb-2">
              <input type="text" value={lessonInput} onChange={(e) => setLessonInput(e.target.value)}
                     onKeyDown={(e) => { if (e.key === 'Enter' && lessonInput.trim()) { onUpdate({ lessonsLearned: [...(person.lessonsLearned || []), lessonInput.trim()] }); setLessonInput(''); } }}
                     placeholder="例: 怒らないで伝えることの大切さ"
                     className="flex-1 p-2 border border-gray-200 rounded text-xs" />
            </div>
            {(person.lessonsLearned || []).map((l, i) => (
              <div key={i} className="text-xs bg-indigo-50 p-1.5 rounded mb-1 flex justify-between">
                <span>・{l}</span>
                <button onClick={() => onUpdate({ lessonsLearned: (person.lessonsLearned || []).filter((_, j) => j !== i) })}>×</button>
              </div>
            ))}
          </div>

          {linked.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-navy-900 mb-1">関連日記（最新5件）</div>
              <div className="space-y-1">
                {linked.slice(0, 5).map((e) => (
                  <div key={e.id} className="text-xs bg-gray-50 p-2 rounded">
                    <div className="text-[10px] text-gray-500">{e.date.slice(0, 10)}</div>
                    <div className="text-gray-700 line-clamp-2">{e.content.slice(0, 150)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button onClick={onRemove} className="inline-flex items-center gap-1 px-2 py-1 bg-rose-50 text-rose-700 rounded text-xs">
            <Trash2 size={10} /> この人物を削除
          </button>
        </div>
      )}
    </div>
  );
}

function findLinkedEntries(entries: JournalEntry[], name: string): JournalEntry[] {
  const key = name.trim();
  if (!key) return [];
  return entries.filter((e) => e.content.includes(key));
}
