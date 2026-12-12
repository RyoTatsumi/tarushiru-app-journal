'use client';

import React, { useState, useMemo } from 'react';
import { JournalEntry } from '@/types';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';

interface Props {
  entries: JournalEntry[];
}

// Emotion → color scale (teal for joy/positive, red-orange for anger/sad, blue for calm)
function emotionToColor(entry: JournalEntry): { bg: string; label: string } {
  const emotions = entry.analysis?.emotions as Record<string, number> | undefined;
  if (!emotions) return { bg: '#f3f4f6', label: '記録のみ' };

  const joy = emotions.joy ?? 0;
  const sadness = emotions.sadness ?? 0;
  const anger = emotions.anger ?? 0;
  const fear = emotions.fear ?? 0;
  const trust = emotions.trust ?? 0;

  const positive = Math.max(joy, trust);
  const negative = Math.max(sadness, anger, fear);

  if (positive > 0.5 && positive > negative + 0.1) {
    const intensity = Math.min(positive, 1);
    return { bg: `rgba(16, 185, 129, ${0.3 + intensity * 0.6})`, label: '穏やか・喜び' };
  }
  if (negative > 0.5 && negative > positive + 0.1) {
    const intensity = Math.min(negative, 1);
    return { bg: `rgba(239, 68, 68, ${0.25 + intensity * 0.55})`, label: '揺れ・不安' };
  }
  const neutral = 0.4 + Math.max(positive, negative) * 0.3;
  return { bg: `rgba(100, 116, 139, ${neutral})`, label: '中立' };
}

export const EmotionHeatmap: React.FC<Props> = ({ entries }) => {
  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const d = new Date();
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d;
  });
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const monthData = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startWeekday = firstDay.getDay();

    // Map entries by date
    const entryByDate: Record<string, JournalEntry[]> = {};
    for (const e of entries) {
      const d = new Date(e.date);
      if (d.getFullYear() === year && d.getMonth() === month) {
        const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        if (!entryByDate[key]) entryByDate[key] = [];
        entryByDate[key].push(e);
      }
    }

    const cells: Array<{ day: number | null; dateKey: string | null; entries: JournalEntry[] }> = [];
    for (let i = 0; i < startWeekday; i++) cells.push({ day: null, dateKey: null, entries: [] });
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateKey: key, entries: entryByDate[key] || [] });
    }
    return { cells, year, month };
  }, [viewMonth, entries]);

  const selectedEntries = selectedDate
    ? entries.filter(e => {
        const d = new Date(e.date);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        return key === selectedDate;
      })
    : [];

  const prevMonth = () => {
    const d = new Date(viewMonth);
    d.setMonth(d.getMonth() - 1);
    setViewMonth(d);
    setSelectedDate(null);
  };
  const nextMonth = () => {
    const d = new Date(viewMonth);
    d.setMonth(d.getMonth() + 1);
    setViewMonth(d);
    setSelectedDate(null);
  };

  const monthLabel = `${monthData.year}年${monthData.month + 1}月`;
  const weekLabels = ['日', '月', '火', '水', '木', '金', '土'];
  const todayKey = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  return (
    <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-navy-900 flex items-center">
          <CalendarIcon size={16} className="mr-2 text-navy-600"/>
          感情のヒートマップ
        </h3>
        <div className="flex items-center space-x-2">
          <button onClick={prevMonth} className="p-1 rounded hover:bg-navy-50"><ChevronLeft size={16}/></button>
          <span className="text-xs font-bold text-navy-900 min-w-[80px] text-center">{monthLabel}</span>
          <button onClick={nextMonth} className="p-1 rounded hover:bg-navy-50"><ChevronRight size={16}/></button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {weekLabels.map(w => (
          <div key={w} className="text-[9px] text-gray-400 text-center font-medium py-1">{w}</div>
        ))}
        {monthData.cells.map((cell, idx) => {
          if (!cell.day) return <div key={idx} className="aspect-square"/>;
          const latest = cell.entries[cell.entries.length - 1];
          const color = latest ? emotionToColor(latest) : null;
          const isToday = cell.dateKey === todayKey;
          const isSelected = cell.dateKey === selectedDate;
          return (
            <button
              key={idx}
              onClick={() => setSelectedDate(cell.entries.length > 0 ? cell.dateKey : null)}
              className={`aspect-square rounded-md flex items-center justify-center text-[10px] font-medium transition-all relative ${
                cell.entries.length > 0 ? 'cursor-pointer hover:scale-105' : 'cursor-default'
              } ${isSelected ? 'ring-2 ring-navy-900' : ''}`}
              style={{
                backgroundColor: color?.bg || '#f9fafb',
                color: color ? 'white' : '#9ca3af',
                border: isToday ? '1.5px solid #1e293b' : '1px solid #f3f4f6',
              }}
              title={color?.label}
            >
              {cell.day}
              {cell.entries.length > 1 && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-amber-400 rounded-full border border-white"/>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-start space-x-3 text-[9px] text-gray-500 pt-1">
        <div className="flex items-center space-x-1"><span className="w-2.5 h-2.5 rounded-sm" style={{background: 'rgba(16,185,129,0.7)'}}/><span>穏やか・喜び</span></div>
        <div className="flex items-center space-x-1"><span className="w-2.5 h-2.5 rounded-sm" style={{background: 'rgba(100,116,139,0.5)'}}/><span>中立</span></div>
        <div className="flex items-center space-x-1"><span className="w-2.5 h-2.5 rounded-sm" style={{background: 'rgba(239,68,68,0.7)'}}/><span>揺れ</span></div>
      </div>

      {selectedEntries.length > 0 && (
        <div className="mt-3 p-3 bg-navy-50 rounded-xl border border-navy-100 animate-in fade-in slide-in-from-top-1">
          <p className="text-[10px] font-bold text-navy-900 mb-2">{new Date(selectedEntries[0].date).toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' })}</p>
          {selectedEntries.map(e => (
            <div key={e.id} className="mb-2 last:mb-0">
              <p className="text-xs text-gray-700 whitespace-pre-wrap leading-relaxed">{e.content.slice(0, 200)}{e.content.length > 200 ? '…' : ''}</p>
              {e.aiComment && (
                <p className="text-[11px] text-navy-600 italic mt-1 pl-2 border-l-2 border-navy-300">{e.aiComment.slice(0, 120)}{e.aiComment.length > 120 ? '…' : ''}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
