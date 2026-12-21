'use client';

import React, { useRef, useState } from 'react';
import { JournalEntry, ImportBatch } from '@/types';
import { parseFile, ParseResult, findDuplicates, ParsedEntry } from '@/lib/importParser';
import { Upload, FileText, Check, AlertCircle, Trash2, ChevronDown, ChevronUp, Calendar, Sparkles, Scissors } from 'lucide-react';

interface Props {
  existingEntries: JournalEntry[];
  batches: ImportBatch[];
  onImport: (entries: JournalEntry[], batch: ImportBatch) => void;
  onUndoBatch: (batchId: string) => void;
  onSplitEntry?: (entryId: string, splits: JournalEntry[]) => void;
}

interface PendingFile {
  id: string;
  file: File;
  result: ParseResult | null;
  error: string | null;
  duplicates: Set<number>;
  excludedIndices: Set<number>;
}

export const ImportLife: React.FC<Props> = ({ existingEntries, batches, onImport, onUndoBatch, onSplitEntry }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<PendingFile[]>([]);
  const [chatMode, setChatMode] = useState<'user_only' | 'conversation'>('user_only');
  const [isParsing, setIsParsing] = useState(false);
  const [expandedBatch, setExpandedBatch] = useState<string | null>(null);
  const [showCompleted, setShowCompleted] = useState<{ count: number; dateRange?: { from: string; to: string } } | null>(null);

  const handleFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    setIsParsing(true);

    const results: PendingFile[] = [];
    for (const f of list) {
      try {
        const r = await parseFile(f, chatMode);
        const dupes = findDuplicates(existingEntries, r.entries);
        results.push({
          id: `pf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          file: f,
          result: r,
          error: null,
          duplicates: dupes,
          excludedIndices: new Set(dupes),  // デフォルトで重複は除外
        });
      } catch (e) {
        results.push({
          id: `pf_${Date.now()}_err`,
          file: f,
          result: null,
          error: (e as Error).message || '解析に失敗しました',
          duplicates: new Set(),
          excludedIndices: new Set(),
        });
      }
    }

    setPending((prev) => [...prev, ...results]);
    setIsParsing(false);
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(e.target.files);
      e.target.value = '';
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const toggleEntry = (fileId: string, idx: number) => {
    setPending((prev) =>
      prev.map((p) => {
        if (p.id !== fileId) return p;
        const next = new Set(p.excludedIndices);
        if (next.has(idx)) next.delete(idx);
        else next.add(idx);
        return { ...p, excludedIndices: next };
      }),
    );
  };

  const removePending = (fileId: string) => {
    setPending((prev) => prev.filter((p) => p.id !== fileId));
  };

  const commitAll = () => {
    const newEntries: JournalEntry[] = [];
    const batch: ImportBatch = {
      id: `ib_${Date.now()}`,
      importedAt: new Date().toISOString(),
      sourceType: pending[0]?.result?.sourceType || 'txt',
      fileName: pending.map((p) => p.file.name).join(', '),
      entryIds: [],
      rawStats: { totalEntries: 0 },
    };

    const allDates: string[] = [];

    for (const p of pending) {
      if (!p.result) continue;
      p.result.entries.forEach((e, idx) => {
        if (p.excludedIndices.has(idx)) return;
        const newEntry: JournalEntry = {
          id: `entry_imp_${Date.now()}_${newEntries.length}`,
          date: e.date,
          content: e.content,
          aiComment: `（過去の記録からインポート: ${p.file.name}）`,
        };
        newEntries.push(newEntry);
        batch.entryIds.push(newEntry.id);
        allDates.push(e.date);
      });
    }

    if (newEntries.length === 0) {
      alert('取り込むエントリーがありません。');
      return;
    }

    allDates.sort();
    batch.rawStats.totalEntries = newEntries.length;
    batch.rawStats.dateRange = {
      from: allDates[0]?.slice(0, 10) || '',
      to: allDates[allDates.length - 1]?.slice(0, 10) || '',
    };

    onImport(newEntries, batch);
    setShowCompleted({ count: newEntries.length, dateRange: batch.rawStats.dateRange });
    setPending([]);
  };

  const totalSelected = pending.reduce(
    (sum, p) => sum + (p.result ? p.result.entries.length - p.excludedIndices.size : 0),
    0,
  );

  return (
    <div className="space-y-6 pb-32">
      <div className="bg-gradient-to-br from-emerald-50 to-indigo-50 rounded-2xl p-6">
        <h2 className="text-xl font-bold text-navy-900 mb-2">IMPORT YOUR LIFE</h2>
        <p className="text-sm text-gray-600 leading-relaxed">
          これまでのテキスト記録を取り込んで、あなたの人生全体を統合します。<br />
          テキスト（.txt / .md / .json / .csv）のみ対応。画像・音声は保存しません。
        </p>
      </div>

      {/* ChatGPT/Claude モード選択 */}
      <div className="bg-white rounded-xl border border-gray-100 p-4">
        <div className="text-xs text-gray-500 mb-2">ChatGPT / Claude 会話履歴の取り込み方</div>
        <div className="flex gap-2">
          <button
            onClick={() => setChatMode('user_only')}
            className={`flex-1 p-2 rounded text-xs ${
              chatMode === 'user_only'
                ? 'bg-navy-900 text-white'
                : 'bg-gray-100 text-gray-600'
            }`}
          >
            自分の発言のみ
          </button>
          <button
            onClick={() => setChatMode('conversation')}
            className={`flex-1 p-2 rounded text-xs ${
              chatMode === 'conversation'
                ? 'bg-navy-900 text-white'
                : 'bg-gray-100 text-gray-600'
            }`}
          >
            会話全体
          </button>
        </div>
        <div className="text-[10px] text-gray-400 mt-2">
          「自分の発言のみ」推奨: AI応答を除外し、純粋な自分の思考だけが記録されます。
        </div>
      </div>

      {/* ドロップゾーン */}
      <div
        onDrop={onDrop}
        onDragOver={(e) => e.preventDefault()}
        className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center hover:border-navy-500 transition-colors"
      >
        <Upload size={32} className="mx-auto text-gray-400 mb-3" />
        <div className="text-sm text-gray-600 mb-3">ファイルをドラッグ&ドロップ、または</div>
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={isParsing}
          className="px-4 py-2 bg-navy-900 text-white rounded-lg text-sm font-medium disabled:opacity-50"
        >
          {isParsing ? '解析中…' : 'ファイルを選択'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".txt,.md,.markdown,.json,.csv,.tsv"
          onChange={onFileChange}
          className="hidden"
        />
        <div className="text-[10px] text-gray-400 mt-3">
          対応: .txt, .md, .json (ChatGPT/Claude履歴, TARUSHIRUバックアップ, 汎用), .csv
        </div>
      </div>

      {/* プレビュー */}
      {pending.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold text-navy-900">
              取り込み予定: {totalSelected}件
            </div>
            <button
              onClick={commitAll}
              disabled={totalSelected === 0}
              className="px-4 py-2 bg-navy-900 text-white rounded-lg text-sm font-medium disabled:opacity-50"
            >
              <Check size={14} className="inline mr-1" />
              統合する
            </button>
          </div>

          {pending.map((p) => (
            <PendingFileCard
              key={p.id}
              pf={p}
              onToggleEntry={(idx) => toggleEntry(p.id, idx)}
              onRemove={() => removePending(p.id)}
            />
          ))}
        </div>
      )}

      {/* 完了ハイライト */}
      {showCompleted && (
        <div className="bg-gradient-to-br from-rose-50 to-amber-50 rounded-2xl p-6 text-center animate-in fade-in slide-in-from-bottom-4 duration-500">
          <Sparkles className="mx-auto text-rose-500 mb-3" size={32} />
          <div className="text-lg font-bold text-navy-900 mb-2">
            これまでの記録が、ひとつにつながりました
          </div>
          <div className="text-sm text-gray-600 mb-1">
            {showCompleted.count}件の日記を取り込みました
          </div>
          {showCompleted.dateRange?.from && (
            <div className="text-xs text-gray-500">
              {showCompleted.dateRange.from} 〜 {showCompleted.dateRange.to}
            </div>
          )}
          <div className="text-xs text-gray-600 mt-4 leading-relaxed">
            MY PROFILE や INSIGHTS、MEMORIES で、取り込んだ記録もすべて分析対象になります。<br />
            これまでの自分と、いまの自分を、ゆっくり出会わせてみてください。
          </div>
          <button
            onClick={() => setShowCompleted(null)}
            className="mt-4 px-4 py-2 bg-white text-navy-900 rounded-lg text-sm border border-gray-200"
          >
            閉じる
          </button>
        </div>
      )}

      {/* 大きすぎるエントリーの分割 */}
      {onSplitEntry && existingEntries.some((e) => e.content.length > 1500) && (
        <LargeEntrySplitter
          entries={existingEntries.filter((e) => e.content.length > 1500)}
          onSplit={onSplitEntry}
        />
      )}

      {/* 過去のインポート履歴 */}
      {batches.length > 0 && (
        <div>
          <div className="text-sm font-semibold text-navy-900 mb-3">インポート履歴</div>
          <div className="space-y-2">
            {batches
              .slice()
              .reverse()
              .map((b) => (
                <div key={b.id} className="bg-white rounded-xl border border-gray-100 p-3">
                  <button
                    onClick={() => setExpandedBatch(expandedBatch === b.id ? null : b.id)}
                    className="w-full flex items-center justify-between"
                  >
                    <div className="text-left">
                      <div className="text-sm text-navy-900 truncate max-w-[220px]">{b.fileName}</div>
                      <div className="text-[10px] text-gray-400 mt-0.5">
                        {new Date(b.importedAt).toLocaleDateString()} ・ {b.rawStats.totalEntries}件
                        {b.rawStats.dateRange?.from && (
                          <> ・ {b.rawStats.dateRange.from} 〜 {b.rawStats.dateRange.to}</>
                        )}
                      </div>
                    </div>
                    {expandedBatch === b.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>

                  {expandedBatch === b.id && (
                    <div className="mt-2 pt-2 border-t border-gray-100">
                      <button
                        onClick={() => {
                          if (confirm(`このバッチ（${b.rawStats.totalEntries}件）を取り消します。よろしいですか？`)) {
                            onUndoBatch(b.id);
                          }
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1 bg-rose-50 text-rose-700 rounded text-xs"
                      >
                        <Trash2 size={12} /> このバッチを取り消す
                      </button>
                    </div>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};

function PendingFileCard({
  pf,
  onToggleEntry,
  onRemove,
}: {
  pf: PendingFile;
  onToggleEntry: (idx: number) => void;
  onRemove: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  if (pf.error || !pf.result) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-xl p-3">
        <div className="flex items-center gap-2">
          <AlertCircle size={16} className="text-rose-600 shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="text-sm text-rose-800 truncate">{pf.file.name}</div>
            <div className="text-xs text-rose-600">{pf.error}</div>
          </div>
          <button onClick={onRemove} className="text-rose-600">
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    );
  }

  const r = pf.result;
  const dupeCount = pf.duplicates.size;
  const selectedCount = r.entries.length - pf.excludedIndices.size;

  return (
    <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
      <div className="p-3 flex items-start gap-3">
        <FileText size={16} className="text-navy-500 shrink-0 mt-1" />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-navy-900 truncate">{pf.file.name}</div>
          <div className="text-xs text-gray-500 mt-0.5">
            <span className="inline-block mr-3">形式: {r.sourceType}</span>
            <span className="inline-block mr-3">検出: {r.entries.length}件</span>
            <span className="inline-block">取込予定: {selectedCount}件</span>
            {dupeCount > 0 && <span className="inline-block ml-3 text-amber-600">重複 {dupeCount}件を除外</span>}
          </div>
          {r.detectedDateRange && (
            <div className="text-[10px] text-gray-400 mt-0.5 inline-flex items-center gap-1">
              <Calendar size={10} /> {r.detectedDateRange.from} 〜 {r.detectedDateRange.to}
            </div>
          )}
          {r.warnings.length > 0 && (
            <div className="mt-1 text-[10px] text-amber-700 bg-amber-50 p-1 rounded">
              {r.warnings.join(' / ')}
            </div>
          )}
        </div>
        <div className="flex gap-1 shrink-0">
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-gray-500 p-1"
          >
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          <button onClick={onRemove} className="text-rose-500 p-1">
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="max-h-96 overflow-y-auto border-t border-gray-100">
          {r.entries.map((e, idx) => (
            <PendingEntryRow
              key={idx}
              entry={e}
              isExcluded={pf.excludedIndices.has(idx)}
              isDuplicate={pf.duplicates.has(idx)}
              onToggle={() => onToggleEntry(idx)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PendingEntryRow({
  entry,
  isExcluded,
  isDuplicate,
  onToggle,
}: {
  entry: ParsedEntry;
  isExcluded: boolean;
  isDuplicate: boolean;
  onToggle: () => void;
}) {
  return (
    <div className={`p-2 border-b border-gray-50 text-xs flex gap-2 ${isExcluded ? 'opacity-40' : ''}`}>
      <input type="checkbox" checked={!isExcluded} onChange={onToggle} className="mt-1" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-gray-500">{entry.date.slice(0, 10)}</span>
          {isDuplicate && <span className="text-[9px] text-amber-700 bg-amber-100 px-1 rounded">重複</span>}
          {entry.dateConfidence === 'low' && (
            <span className="text-[9px] text-rose-700 bg-rose-100 px-1 rounded">日付推測</span>
          )}
        </div>
        <div className="text-gray-700 mt-0.5 line-clamp-2">{entry.content.slice(0, 200)}</div>
      </div>
    </div>
  );
}

function LargeEntrySplitter({
  entries,
  onSplit,
}: {
  entries: JournalEntry[];
  onSplit: (entryId: string, splits: JournalEntry[]) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const handleSplit = (entry: JournalEntry) => {
    const chunks = splitBlob(entry.content, 1500, 100);
    if (chunks.length <= 1) {
      alert('この記録はこれ以上細かく分割できません。');
      return;
    }
    if (!confirm(`「${entry.content.slice(0, 20)}…」を${chunks.length}件に分割します。よろしいですか？`)) return;

    const base = new Date(entry.date);
    const splits: JournalEntry[] = chunks.map((chunk, i) => {
      const d = new Date(base);
      d.setDate(d.getDate() - (chunks.length - 1 - i));  // 古→新
      return {
        id: `entry_split_${Date.now()}_${i}`,
        date: d.toISOString(),
        content: chunk,
        aiComment: `（元の記録「${entry.content.slice(0, 15)}…」から分割）`,
      };
    });
    onSplit(entry.id, splits);
  };

  return (
    <div className="bg-amber-50 rounded-xl border border-amber-200 p-4">
      <button onClick={() => setExpanded(!expanded)} className="w-full text-left">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold text-amber-900 inline-flex items-center gap-1">
              <Scissors size={14} /> 大きすぎる記録を分割
            </div>
            <div className="text-xs text-amber-700 mt-0.5">
              {entries.length}件の長文エントリーがあります。分割するとMY PROFILE / INSIGHTS / CHRONICLE で扱いやすくなります。
            </div>
          </div>
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </div>
      </button>

      {expanded && (
        <div className="mt-3 space-y-2">
          {entries.slice(0, 20).map((e) => {
            const estimatedChunks = Math.max(1, Math.ceil(e.content.length / 1500));
            return (
              <div key={e.id} className="bg-white rounded p-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="text-gray-500 text-[10px]">{e.date.slice(0, 10)} ・ {e.content.length}文字</div>
                    <div className="text-gray-700 line-clamp-1">{e.content.slice(0, 80)}…</div>
                  </div>
                  <button
                    onClick={() => handleSplit(e)}
                    className="shrink-0 px-2 py-1 bg-amber-100 text-amber-800 rounded text-xs inline-flex items-center gap-1"
                  >
                    <Scissors size={10} /> {estimatedChunks}件に分割
                  </button>
                </div>
              </div>
            );
          })}
          {entries.length > 20 && (
            <div className="text-[10px] text-amber-700">※ 上から20件まで表示。分割するとリストが更新されます。</div>
          )}
        </div>
      )}
    </div>
  );
}

// シンプルなテキストブロック分割（importParser の splitIntoChunks と同等）
function splitBlob(text: string, maxLen = 1500, minLen = 100): string[] {
  const paragraphs = text.split(/\n\s*\n+/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let buf = '';
  for (const p of paragraphs) {
    if (buf.length + p.length + 2 <= maxLen) {
      buf = buf ? `${buf}\n\n${p}` : p;
    } else {
      if (buf.length >= minLen) chunks.push(buf);
      if (p.length > maxLen) {
        for (let i = 0; i < p.length; i += maxLen) chunks.push(p.slice(i, i + maxLen));
        buf = '';
      } else {
        buf = p;
      }
    }
  }
  if (buf.length >= minLen) chunks.push(buf);
  else if (buf && chunks.length > 0) chunks[chunks.length - 1] += `\n\n${buf}`;
  else if (buf) chunks.push(buf);
  return chunks;
}
