'use client';

import React, { useMemo, useState } from 'react';
import { JournalEntry, ChronicleEvent, ChronicleKind, UserProfile } from '@/types';
import { extractChronicle } from '@/lib/aiService';
import { Sparkles, Plus, Trash2, Edit3, Book, Briefcase, Compass, Heart, Users, Plane, Trophy, RefreshCw, Milestone } from 'lucide-react';

interface Props {
  entries: JournalEntry[];
  events: ChronicleEvent[];
  profile: UserProfile | null;
  onUpdate: (events: ChronicleEvent[]) => void;
}

const KIND_ICON: Record<ChronicleKind, React.ReactNode> = {
  turning_point: <Milestone size={14} />,
  career: <Briefcase size={14} />,
  challenge: <Compass size={14} />,
  encounter: <Users size={14} />,
  parting: <Heart size={14} />,
  travel: <Plane size={14} />,
  achievement: <Trophy size={14} />,
  value_shift: <RefreshCw size={14} />,
  experience: <Book size={14} />,
};

const KIND_LABEL: Record<ChronicleKind, string> = {
  turning_point: '人生の転機',
  career: 'キャリア',
  challenge: '挑戦',
  encounter: '出会い',
  parting: '別れ',
  travel: '移動・体験',
  achievement: '達成',
  value_shift: '価値観の変化',
  experience: '印象的な体験',
};

export const Chronicle: React.FC<Props> = ({ entries, events, profile, onUpdate }) => {
  const [isExtracting, setIsExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isAddingManual, setIsAddingManual] = useState(false);
  const [draft, setDraft] = useState({ date: '', kind: 'experience' as ChronicleKind, title: '', description: '' });
  const [editingId, setEditingId] = useState<string | null>(null);

  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => a.date.localeCompare(b.date)),
    [events],
  );

  const groupedByYear = useMemo(() => {
    const map = new Map<string, ChronicleEvent[]>();
    for (const e of sortedEvents) {
      const year = e.date.slice(0, 4);
      const list = map.get(year) || [];
      list.push(e);
      map.set(year, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [sortedEvents]);

  const handleExtract = async () => {
    const totalChars = entries.reduce((sum, e) => sum + e.content.length, 0);
    if (entries.length === 0 || totalChars < 500) {
      setError('記録の情報が足りません。日記を書くか、過去の記録をインポートしてから再度お試しください。');
      return;
    }
    setIsExtracting(true);
    setError(null);
    try {
      const result = await extractChronicle(entries);
      if (!result.events || result.events.length === 0) {
        const msg = (result as { message?: string }).message;
        setError(msg || '年表に残すイベントを抽出できませんでした。文章内に「◯年に」「◯歳の時」などの時期の手がかりがあると抽出されやすくなります。');
        setIsExtracting(false);
        return;
      }
      const now = new Date().toISOString();
      const newEvents: ChronicleEvent[] = result.events.map((e, idx) => ({
        id: `ce_${Date.now()}_${idx}`,
        date: e.date,
        kind: e.kind as ChronicleKind,
        title: e.title,
        description: e.description,
        entryIds: e.entryIds,
        userAdded: false,
      }));
      const userAdded = events.filter((e) => e.userAdded);
      onUpdate([...userAdded, ...newEvents]);
    } catch (e) {
      console.error(e);
      setError('分析に失敗しました。');
    } finally {
      setIsExtracting(false);
    }
  };

  const addManual = () => {
    if (!draft.date || !draft.title.trim()) return;
    const now = new Date().toISOString();
    const newEvent: ChronicleEvent = {
      id: `ce_m_${Date.now()}`,
      date: draft.date,
      kind: draft.kind,
      title: draft.title.trim(),
      description: draft.description.trim(),
      userAdded: true,
    };
    onUpdate([...events, newEvent]);
    setDraft({ date: '', kind: 'experience', title: '', description: '' });
    setIsAddingManual(false);
  };

  const removeEvent = (id: string) => {
    onUpdate(events.filter((e) => e.id !== id));
  };

  const birthYear = profile?.history ? extractBirthYear(profile.history) : null;

  return (
    <div className="space-y-6 pb-32">
      <div className="bg-gradient-to-br from-indigo-50 to-rose-50 rounded-2xl p-6">
        <h2 className="text-xl font-bold text-navy-900 mb-2">MY CHRONICLE</h2>
        <p className="text-sm text-gray-600 leading-relaxed">
          あなたの人生の年表。日記から抽出した出来事と、あなた自身が加える出来事で、
          一冊の伝記のように形作られていきます。
        </p>
        <div className="mt-4 flex gap-2 flex-wrap">
          <button
            onClick={handleExtract}
            disabled={isExtracting || entries.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white rounded-lg text-sm font-medium disabled:opacity-50"
          >
            <Sparkles size={16} />
            {isExtracting ? '抽出中…' : '日記から自動抽出'}
          </button>
          <button
            onClick={() => setIsAddingManual(!isAddingManual)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white text-navy-900 rounded-lg text-sm border border-gray-200"
          >
            <Plus size={16} />
            手動で追加
          </button>
        </div>
        {error && <div className="mt-3 text-sm text-rose-700 bg-rose-50 p-3 rounded-lg">{error}</div>}
      </div>

      {isAddingManual && (
        <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
          <input
            type="date"
            value={draft.date}
            onChange={(e) => setDraft({ ...draft, date: e.target.value })}
            className="w-full p-2 border border-gray-200 rounded text-sm"
          />
          <select
            value={draft.kind}
            onChange={(e) => setDraft({ ...draft, kind: e.target.value as ChronicleKind })}
            className="w-full p-2 border border-gray-200 rounded text-sm"
          >
            {Object.entries(KIND_LABEL).map(([k, l]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </select>
          <input
            type="text"
            placeholder="タイトル（例: 退職して独立）"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            className="w-full p-2 border border-gray-200 rounded text-sm"
          />
          <textarea
            placeholder="説明（任意）"
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            rows={2}
            className="w-full p-2 border border-gray-200 rounded text-sm"
          />
          <div className="flex gap-2">
            <button onClick={addManual} className="px-3 py-1 bg-navy-900 text-white rounded text-xs">追加</button>
            <button onClick={() => setIsAddingManual(false)} className="px-3 py-1 bg-gray-100 text-gray-700 rounded text-xs">キャンセル</button>
          </div>
        </div>
      )}

      {sortedEvents.length === 0 && !isExtracting && (
        <div className="text-center py-12 text-gray-400 text-sm">
          まだ年表に出来事がありません。
        </div>
      )}

      <div className="space-y-6">
        {groupedByYear.map(([year, yEvents]) => (
          <div key={year}>
            <div className="flex items-center gap-3 mb-3">
              <div className="text-lg font-bold text-navy-900">{year}</div>
              {birthYear && (
                <div className="text-xs text-gray-400">
                  {parseInt(year) - birthYear}歳
                </div>
              )}
              <div className="flex-1 h-px bg-gray-200" />
              <div className="text-xs text-gray-400">{yEvents.length}件</div>
            </div>
            <div className="space-y-2 ml-2 border-l-2 border-gray-200 pl-4">
              {yEvents.map((ev) => (
                <div key={ev.id} className="bg-white rounded-lg border border-gray-100 p-3 relative">
                  <div className="absolute -left-[22px] top-4 w-3 h-3 bg-navy-900 rounded-full" />
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                        <span className="inline-flex items-center gap-1">
                          {KIND_ICON[ev.kind]} {KIND_LABEL[ev.kind]}
                        </span>
                        <span>{ev.date}</span>
                        {ev.userAdded && <span className="text-[9px] bg-blue-50 text-blue-700 px-1 rounded">手動</span>}
                      </div>
                      <div className="text-sm font-medium text-navy-900">{ev.title}</div>
                      {ev.description && <div className="text-xs text-gray-600 mt-1">{ev.description}</div>}
                    </div>
                    <button onClick={() => removeEvent(ev.id)} className="text-rose-400 p-1">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

function extractBirthYear(history: string): number | null {
  const m = history.match(/(\d{4})年生まれ|生年\s*[:：]?\s*(\d{4})/);
  if (m) return parseInt(m[1] || m[2]);
  return null;
}
