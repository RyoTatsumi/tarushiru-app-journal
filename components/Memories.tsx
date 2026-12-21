'use client';

import React, { useMemo, useState } from 'react';
import { JournalEntry, MemorySettings } from '@/types';
import { Calendar, Heart, Sunrise, History, Settings as SettingsIcon } from 'lucide-react';

interface Props {
  entries: JournalEntry[];
  settings: MemorySettings;
  onUpdateSettings: (s: MemorySettings) => void;
}

type MemoryKind = 'yearly' | 'season' | 'fulfillment' | 'turning' | 'rediscover';

export const Memories: React.FC<Props> = ({ entries, settings, onUpdateSettings }) => {
  const [kind, setKind] = useState<MemoryKind>('yearly');
  const [showSettings, setShowSettings] = useState(false);

  const now = useMemo(() => new Date(), []);
  const hiddenThemes = new Set(settings.hiddenThemes || []);

  const filterHidden = (entry: JournalEntry): boolean => {
    const themes = entry.analysis?.themes || [];
    return !themes.some((t) => hiddenThemes.has(t));
  };

  const memories = useMemo(() => {
    const filtered = entries.filter(filterHidden);
    switch (kind) {
      case 'yearly':
        return filterYearsAgo(filtered, now);
      case 'season':
        return filterSameSeason(filtered, now);
      case 'fulfillment':
        return filterHighFulfillment(filtered);
      case 'turning':
        return filterTurningPoints(filtered);
      case 'rediscover':
        return filterRediscover(filtered);
      default:
        return [];
    }
  }, [entries, kind, now, hiddenThemes]);

  const toggleTheme = (theme: string) => {
    const next = new Set(hiddenThemes);
    if (next.has(theme)) next.delete(theme);
    else next.add(theme);
    onUpdateSettings({ ...settings, hiddenThemes: Array.from(next) });
  };

  const allThemes = useMemo(() => {
    const set = new Set<string>();
    for (const e of entries) {
      (e.analysis?.themes || []).forEach((t) => set.add(t));
    }
    return Array.from(set);
  }, [entries]);

  return (
    <div className="space-y-6 pb-32">
      <div className="bg-gradient-to-br from-rose-50 to-amber-50 rounded-2xl p-6">
        <h2 className="text-xl font-bold text-navy-900 mb-2">MEMORIES</h2>
        <p className="text-sm text-gray-600 leading-relaxed">
          過去の自分と、もう一度出会う場所。<br />
          当時の原文をそのまま読めます。
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {([
          ['yearly', '何年前の今日', History],
          ['season', '同じ季節', Sunrise],
          ['fulfillment', '充実した日々', Heart],
          ['turning', '大きな決断', Calendar],
          ['rediscover', '久しぶりに', Sunrise],
        ] as const).map(([key, label, Icon]) => (
          <button
            key={key}
            onClick={() => setKind(key)}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs whitespace-nowrap ${
              kind === key ? 'bg-navy-900 text-white' : 'bg-gray-100 text-gray-600'
            }`}
          >
            <Icon size={12} />
            {label}
          </button>
        ))}
      </div>

      <button
        onClick={() => setShowSettings(!showSettings)}
        className="inline-flex items-center gap-1 text-xs text-gray-500"
      >
        <SettingsIcon size={12} /> 表示したくないテーマを設定
      </button>

      {showSettings && (
        <div className="bg-white rounded-xl border border-gray-100 p-3">
          <div className="text-xs text-gray-500 mb-2">チェックを外すと、そのテーマの思い出は表示されません。</div>
          <div className="flex flex-wrap gap-2">
            {allThemes.map((t) => (
              <button
                key={t}
                onClick={() => toggleTheme(t)}
                className={`px-2 py-1 rounded text-[10px] ${
                  hiddenThemes.has(t) ? 'bg-gray-200 text-gray-500 line-through' : 'bg-indigo-50 text-indigo-700'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        {memories.length === 0 && (
          <div className="text-center py-12 text-gray-400 text-sm">該当する思い出が見つかりませんでした。</div>
        )}
        {memories.map((m) => (
          <MemoryCard key={m.id} entry={m} />
        ))}
      </div>
    </div>
  );
};

function MemoryCard({ entry }: { entry: JournalEntry }) {
  const date = new Date(entry.date);
  const yearsAgo = new Date().getFullYear() - date.getFullYear();
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-4">
      <div className="flex items-center gap-2 text-xs text-gray-500 mb-2">
        <Calendar size={12} />
        {date.toLocaleDateString()}
        {yearsAgo > 0 && <span className="text-rose-500 font-medium">・{yearsAgo}年前</span>}
      </div>
      <div className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">
        {entry.content.length > 400 ? entry.content.slice(0, 400) + '…' : entry.content}
      </div>
      {entry.aiComment && (
        <div className="mt-2 text-xs text-gray-500 italic bg-gray-50 p-2 rounded">
          当時のAIコメント: {entry.aiComment}
        </div>
      )}
    </div>
  );
}

// ------- フィルタ関数 -------

function filterYearsAgo(entries: JournalEntry[], now: Date): JournalEntry[] {
  const m = now.getMonth();
  const d = now.getDate();
  return entries
    .filter((e) => {
      const date = new Date(e.date);
      return date.getMonth() === m && Math.abs(date.getDate() - d) <= 3 && date < now;
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

function filterSameSeason(entries: JournalEntry[], now: Date): JournalEntry[] {
  const seasonStart = (month: number) => {
    if (month >= 2 && month <= 4) return 2;      // 春
    if (month >= 5 && month <= 7) return 5;      // 夏
    if (month >= 8 && month <= 10) return 8;     // 秋
    return 11;                                   // 冬
  };
  const sNow = seasonStart(now.getMonth());
  const currentYear = now.getFullYear();
  return entries
    .filter((e) => {
      const date = new Date(e.date);
      return seasonStart(date.getMonth()) === sNow && date.getFullYear() < currentYear;
    })
    .slice(-30);
}

function filterHighFulfillment(entries: JournalEntry[]): JournalEntry[] {
  return entries
    .filter((e) => {
      const em = e.analysis?.emotions;
      if (!em) return false;
      const positive = (em.joy || 0) + (em.calm || 0) + (em.excitement || 0) + (em.trust || 0);
      return positive >= 2.5;
    })
    .sort((a, b) => {
      const scoreA = sumPositive(a);
      const scoreB = sumPositive(b);
      return scoreB - scoreA;
    })
    .slice(0, 20);
}

function sumPositive(e: JournalEntry): number {
  const em = e.analysis?.emotions;
  if (!em) return 0;
  return (em.joy || 0) + (em.calm || 0) + (em.excitement || 0) + (em.trust || 0);
}

function filterTurningPoints(entries: JournalEntry[]): JournalEntry[] {
  const keywords = ['決めた', '決断', '選んだ', '退職', '転職', '結婚', '離婚', '始める', '辞める', '引っ越', '卒業', '入社', '独立', '選択'];
  return entries
    .filter((e) => keywords.some((k) => e.content.includes(k)))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 30);
}

function filterRediscover(entries: JournalEntry[]): JournalEntry[] {
  // 365日より前の、ランダムに10件
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - 1);
  const old = entries.filter((e) => new Date(e.date) < cutoff);
  const shuffled = [...old].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 10);
}
