'use client';

import React, { useState, useMemo, useRef } from 'react';
import { HealthRecord, JournalEntry } from '@/types';
import { parseHealthCSV } from '@/lib/healthParser';
import { useToast } from '@/components/Toast';
import { Upload, Activity, Heart, Moon, Footprints, Flame, Trash2, FileText } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';

interface Props {
  records: HealthRecord[];
  journalEntries: JournalEntry[];
  onImport: (records: HealthRecord[]) => void;
  onClear: () => void;
}

export const HealthImport: React.FC<Props> = ({ records, journalEntries, onImport, onClear }) => {
  const { showToast, showConfirm } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    try {
      const text = await file.text();
      const result = parseHealthCSV(text, file.name);
      if (result.records.length === 0) {
        showToast('有効なデータが見つかりませんでした', 'error');
        return;
      }

      // Merge with existing records (newer wins per date)
      const merged = new Map<string, HealthRecord>();
      records.forEach(r => merged.set(r.date, r));
      result.records.forEach(r => {
        const existing = merged.get(r.date);
        merged.set(r.date, existing ? { ...existing, ...r } : r);
      });
      const sorted = Array.from(merged.values()).sort((a, b) => a.date.localeCompare(b.date));

      onImport(sorted);
      setPreviewText(
        `${result.records.length}件のデータをインポートしました。\n` +
        (result.warnings.length > 0 ? `\n警告: ${result.warnings.join(', ')}` : '') +
        (result.skipped > 0 ? `\nスキップ: ${result.skipped}行` : '')
      );
      showToast(`${result.records.length}件インポート完了`, 'success');
    } catch (e) {
      console.error(e);
      showToast('ファイルの読み込みに失敗しました', 'error');
    }
  };

  const correlation = useMemo(() => {
    if (records.length < 7 || journalEntries.length < 3) return null;

    // Merge health + emotion by date
    const emotionByDate: Record<string, { joy: number; anxiety: number; sadness: number }> = {};
    journalEntries.forEach(e => {
      const date = e.date.split('T')[0];
      if (e.analysis?.emotions) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const em = e.analysis.emotions as any;
        emotionByDate[date] = {
          joy: em.joy ?? 0,
          anxiety: em.anxiety ?? em.fear ?? 0,
          sadness: em.sadness ?? 0,
        };
      }
    });

    const matched = records
      .filter(r => emotionByDate[r.date])
      .map(r => ({
        date: r.date,
        sleep: r.sleepHours,
        steps: r.steps,
        hr: r.heartRateAvg,
        joy: emotionByDate[r.date].joy * 10,
        anxiety: emotionByDate[r.date].anxiety * 10,
      }));

    return matched;
  }, [records, journalEntries]);

  const stats = useMemo(() => {
    const sleep = records.filter(r => r.sleepHours).map(r => r.sleepHours!);
    const steps = records.filter(r => r.steps).map(r => r.steps!);
    const hr = records.filter(r => r.heartRateAvg).map(r => r.heartRateAvg!);
    const cal = records.filter(r => r.caloriesBurned).map(r => r.caloriesBurned!);
    const avg = (arr: number[]) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
    return {
      sleepAvg: avg(sleep),
      stepsAvg: avg(steps),
      hrAvg: avg(hr),
      calAvg: avg(cal),
      count: records.length,
    };
  }, [records]);

  const handleClear = () => {
    showConfirm({
      message: '全ヘルスデータを削除しますか？（日記データは残ります）',
      onConfirm: () => {
        onClear();
        setPreviewText(null);
        showToast('ヘルスデータを削除しました', 'success');
      },
      confirmLabel: '削除',
      cancelLabel: 'キャンセル',
    });
  };

  return (
    <div className="bg-gradient-to-br from-rose-50 to-amber-50 p-5 rounded-2xl border border-rose-100 space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-sm font-bold text-navy-900 flex items-center">
            <Activity size={16} className="mr-2 text-rose-500"/>
            健康データ連携
          </h3>
          <p className="text-[10px] text-gray-500 mt-0.5">Redmi / Apple Health / Google Fit などからCSVでインポート</p>
        </div>
        {records.length > 0 && (
          <button onClick={handleClear} className="text-[10px] text-gray-400 hover:text-red-500 flex items-center space-x-1">
            <Trash2 size={12}/><span>全削除</span>
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.tsv,.txt"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = '';
        }}
        className="hidden"
      />

      <button
        onClick={() => fileInputRef.current?.click()}
        className="w-full bg-rose-500 text-white py-3 rounded-xl font-bold hover:bg-rose-600 transition-all flex items-center justify-center space-x-2 shadow-md"
      >
        <Upload size={16}/>
        <span>CSVファイルをインポート</span>
      </button>

      <details className="text-[11px]">
        <summary className="cursor-pointer text-gray-500 hover:text-navy-700 flex items-center">
          <FileText size={12} className="mr-1"/>
          <span>対応フォーマット・取得方法</span>
        </summary>
        <div className="mt-2 pl-4 space-y-1 text-gray-600">
          <p>• Mi Fitness / Zepp Life: エクスポート機能からCSV取得</p>
          <p>• Apple Health: ショートカットアプリで日次CSV書き出し</p>
          <p>• Google Fit: データエクスポート → Takeout</p>
          <p>• 認識列: date, sleep_hours, steps, heart_rate, calories, weight, spo2, stress</p>
          <p>• 日本語列（日付・睡眠時間・歩数・心拍・消費カロリーなど）にも対応</p>
        </div>
      </details>

      {previewText && (
        <div className="p-3 bg-white rounded-xl border border-rose-100 text-xs text-gray-700 whitespace-pre-line">
          {previewText}
        </div>
      )}

      {records.length > 0 && (
        <>
          <div className="grid grid-cols-4 gap-2">
            <StatCard icon={Moon} label="平均睡眠" value={stats.sleepAvg ? `${stats.sleepAvg.toFixed(1)}h` : '-'} color="text-indigo-600"/>
            <StatCard icon={Footprints} label="平均歩数" value={stats.stepsAvg ? Math.round(stats.stepsAvg).toLocaleString() : '-'} color="text-emerald-600"/>
            <StatCard icon={Heart} label="平均心拍" value={stats.hrAvg ? Math.round(stats.hrAvg).toString() : '-'} color="text-rose-600"/>
            <StatCard icon={Flame} label="消費kcal" value={stats.calAvg ? Math.round(stats.calAvg).toString() : '-'} color="text-orange-600"/>
          </div>

          {correlation && correlation.length >= 3 && (
            <div className="bg-white p-3 rounded-xl border border-rose-100">
              <p className="text-[11px] font-bold text-navy-900 mb-2">睡眠 × 感情の相関（{correlation.length}日分マッチ）</p>
              <ResponsiveContainer width="100%" height={160}>
                <LineChart data={correlation}>
                  <XAxis dataKey="date" fontSize={9} tickFormatter={d => d.slice(5)}/>
                  <YAxis yAxisId="left" fontSize={9} />
                  <YAxis yAxisId="right" orientation="right" fontSize={9} domain={[0, 10]}/>
                  <Tooltip wrapperStyle={{ fontSize: 10 }}/>
                  <Legend wrapperStyle={{ fontSize: 10 }}/>
                  <Line yAxisId="left" type="monotone" dataKey="sleep" stroke="#6366f1" name="睡眠h" strokeWidth={2} dot={false}/>
                  <Line yAxisId="right" type="monotone" dataKey="joy" stroke="#10b981" name="喜び" strokeWidth={1.5} dot={false}/>
                  <Line yAxisId="right" type="monotone" dataKey="anxiety" stroke="#ef4444" name="不安" strokeWidth={1.5} dot={false}/>
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          <p className="text-[10px] text-gray-500 text-center">
            全{stats.count}日分のデータを保持中 ・ 最新: {records[records.length - 1]?.date}
          </p>
        </>
      )}
    </div>
  );
};

const StatCard: React.FC<{ icon: React.ElementType; label: string; value: string; color: string }> = ({ icon: Icon, label, value, color }) => (
  <div className="bg-white p-2 rounded-lg border border-gray-100 text-center">
    <Icon size={14} className={`${color} mx-auto mb-0.5`}/>
    <p className="text-[9px] text-gray-500">{label}</p>
    <p className="text-xs font-bold text-navy-900">{value}</p>
  </div>
);
