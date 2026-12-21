'use client';

import React, { useMemo, useState } from 'react';
import { JournalEntry, MyProfileData, ProfileItem, PROFILE_CATEGORY_LABELS, ProfileCategoryKey, UserProfile } from '@/types';
import { analyzeMyProfile } from '@/lib/aiService';
import { Sparkles, Check, X, Edit3, FileText, Download, ChevronDown, ChevronUp, BookOpen } from 'lucide-react';

interface Props {
  entries: JournalEntry[];
  profile: UserProfile | null;
  myProfile: MyProfileData;
  onUpdate: (data: MyProfileData) => void;
}

export const MyProfile: React.FC<Props> = ({ entries, profile, myProfile, onUpdate }) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<ProfileCategoryKey>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');

  const groupedItems = useMemo(() => {
    const map = new Map<ProfileCategoryKey, ProfileItem[]>();
    for (const item of myProfile.items) {
      const existing = map.get(item.category) || [];
      existing.push(item);
      map.set(item.category, existing);
    }
    return map;
  }, [myProfile.items]);

  const handleAnalyze = async () => {
    const totalChars = entries.reduce((sum, e) => sum + e.content.length, 0);
    if (entries.length === 0 || totalChars < 500) {
      setError('記録の情報が足りません。日記を書くか、過去の記録をインポートしてから再度お試しください。');
      return;
    }
    setIsAnalyzing(true);
    setError(null);
    try {
      const result = await analyzeMyProfile(entries, profile);
      if (result.items.length === 0) {
        setError(result.message || '根拠が十分な項目を抽出できませんでした。記録を増やしてから再度お試しください。');
        setIsAnalyzing(false);
        return;
      }

      const now = new Date().toISOString();
      const newItems: ProfileItem[] = result.items.map((r, idx) => {
        // 既存の承認済み項目は上書きしない
        const existing = myProfile.items.find(
          (i) => i.category === r.category && i.status !== 'ai_suggestion' && i.content === r.content,
        );
        if (existing) return existing;

        return {
          id: `pi_${Date.now()}_${idx}`,
          category: r.category as ProfileCategoryKey,
          content: r.content,
          originalAiContent: r.content,
          evidence: r.evidence || [],
          status: 'ai_suggestion' as const,
          confidence: r.confidence ?? 0.5,
          createdAt: now,
          updatedAt: now,
        };
      });

      // 既存の user_approved / user_modified はそのまま残す
      const approvedItems = myProfile.items.filter(
        (i) => i.status === 'user_approved' || i.status === 'user_modified',
      );
      // 新しい AI 提案を追加（重複除外）
      const uniqueNew = newItems.filter(
        (n) => !approvedItems.some((a) => a.category === n.category && a.content === n.content),
      );

      onUpdate({
        items: [...approvedItems, ...uniqueNew],
        lastAnalyzedAt: now,
        lastAnalyzedEntryCount: entries.length,
      });
    } catch (e) {
      console.error(e);
      setError('分析に失敗しました。');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const updateItem = (id: string, patch: Partial<ProfileItem>) => {
    const now = new Date().toISOString();
    onUpdate({
      ...myProfile,
      items: myProfile.items.map((i) => (i.id === id ? { ...i, ...patch, updatedAt: now } : i)),
    });
  };

  const approveItem = (item: ProfileItem) => updateItem(item.id, { status: 'user_approved' });
  const rejectItem = (item: ProfileItem) => {
    onUpdate({ ...myProfile, items: myProfile.items.filter((i) => i.id !== item.id) });
  };

  const startEdit = (item: ProfileItem) => {
    setEditingId(item.id);
    setEditText(item.content);
  };

  const saveEdit = (item: ProfileItem) => {
    const now = new Date().toISOString();
    const history = item.updateHistory || [];
    history.push({ date: now, content: item.content, reason: 'user_edit' });
    updateItem(item.id, {
      content: editText.trim(),
      status: 'user_modified',
      updateHistory: history,
    });
    setEditingId(null);
    setEditText('');
  };

  const exportMarkdown = () => {
    const lines: string[] = [];
    lines.push(`# ${profile?.name || 'あなた'}の取扱説明書`);
    lines.push(`\n生成日: ${new Date().toISOString().slice(0, 10)}`);
    lines.push(`対象日記: ${entries.length}件\n`);

    for (const key of Object.keys(PROFILE_CATEGORY_LABELS) as ProfileCategoryKey[]) {
      const items = groupedItems.get(key) || [];
      if (items.length === 0) continue;
      lines.push(`\n## ${PROFILE_CATEGORY_LABELS[key]}\n`);
      for (const it of items) {
        const tag =
          it.status === 'user_approved'
            ? '✓'
            : it.status === 'user_modified'
              ? '✎'
              : '◇';
        lines.push(`- ${tag} ${it.content}`);
      }
    }
    lines.push('\n---');
    lines.push('※ ✓=本人承認 / ✎=本人修正 / ◇=AI仮説（未確認）');
    lines.push('※ このドキュメントはTARUSHIRU Journalが生成したものです。GPT・Claudeなど外部AIに渡して、自分向けの対話や提案に活用できます。');

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    downloadBlob(blob, `my-profile-${new Date().toISOString().slice(0, 10)}.md`);
  };

  const exportJson = () => {
    const payload = { generatedAt: new Date().toISOString(), owner: profile?.name || '', items: myProfile.items };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    downloadBlob(blob, `my-profile-${new Date().toISOString().slice(0, 10)}.json`);
  };

  const toggleCategory = (key: ProfileCategoryKey) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const totalItems = myProfile.items.length;
  const approvedCount = myProfile.items.filter((i) => i.status === 'user_approved' || i.status === 'user_modified').length;

  return (
    <div className="space-y-6 pb-32">
      {/* ヘッダー */}
      <div className="bg-gradient-to-br from-indigo-50 to-rose-50 rounded-2xl p-6">
        <h2 className="text-xl font-bold text-navy-900 mb-2">MY PROFILE</h2>
        <p className="text-sm text-gray-600 leading-relaxed">
          日記から抽出した、あなた自身の取扱説明書。<br />
          AIの仮説はあくまで提案。あなたが承認・修正・却下することで、あなただけのプロフィールになります。
        </p>
        <div className="mt-4 flex gap-2 flex-wrap">
          <button
            onClick={handleAnalyze}
            disabled={isAnalyzing || entries.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white rounded-lg text-sm font-medium disabled:opacity-50"
          >
            <Sparkles size={16} />
            {isAnalyzing ? '分析中…' : totalItems === 0 ? 'AIで取説を生成' : 'AIで再分析・追加'}
          </button>
          {totalItems > 0 && (
            <>
              <button
                onClick={exportMarkdown}
                className="inline-flex items-center gap-2 px-3 py-2 bg-white text-navy-900 rounded-lg text-sm border border-gray-200"
              >
                <FileText size={14} /> Markdown
              </button>
              <button
                onClick={exportJson}
                className="inline-flex items-center gap-2 px-3 py-2 bg-white text-navy-900 rounded-lg text-sm border border-gray-200"
              >
                <Download size={14} /> JSON
              </button>
            </>
          )}
        </div>
        {error && <div className="mt-3 text-sm text-rose-700 bg-rose-50 p-3 rounded-lg">{error}</div>}
        {totalItems > 0 && (
          <div className="mt-3 text-xs text-gray-500">
            全{totalItems}項目 / 承認・修正済み {approvedCount}項目
            {myProfile.lastAnalyzedAt && (
              <> / 最終分析: {new Date(myProfile.lastAnalyzedAt).toLocaleDateString()}</>
            )}
          </div>
        )}
      </div>

      {/* カテゴリー一覧 */}
      {(Object.keys(PROFILE_CATEGORY_LABELS) as ProfileCategoryKey[]).map((key) => {
        const items = groupedItems.get(key) || [];
        if (items.length === 0) return null;
        const isExpanded = expandedCategories.has(key);

        return (
          <div key={key} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <button
              onClick={() => toggleCategory(key)}
              className="w-full flex items-center justify-between p-4 hover:bg-gray-50"
            >
              <div className="text-left">
                <div className="text-sm font-semibold text-navy-900">{PROFILE_CATEGORY_LABELS[key]}</div>
                <div className="text-xs text-gray-500 mt-0.5">{items.length}項目</div>
              </div>
              {isExpanded ? <ChevronUp size={18} className="text-gray-400" /> : <ChevronDown size={18} className="text-gray-400" />}
            </button>

            {isExpanded && (
              <div className="divide-y divide-gray-100">
                {items.map((item) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    entries={entries}
                    isEditing={editingId === item.id}
                    editText={editText}
                    setEditText={setEditText}
                    onApprove={() => approveItem(item)}
                    onReject={() => rejectItem(item)}
                    onStartEdit={() => startEdit(item)}
                    onSaveEdit={() => saveEdit(item)}
                    onCancelEdit={() => setEditingId(null)}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}

      {totalItems === 0 && !isAnalyzing && (
        <div className="text-center py-12 text-gray-400 text-sm">
          まだプロフィールが生成されていません。<br />
          3件以上の日記を書いてから「AIで取説を生成」を押してください。
        </div>
      )}
    </div>
  );
};

function ItemRow({
  item, entries, isEditing, editText, setEditText,
  onApprove, onReject, onStartEdit, onSaveEdit, onCancelEdit,
}: {
  item: ProfileItem;
  entries: JournalEntry[];
  isEditing: boolean;
  editText: string;
  setEditText: (s: string) => void;
  onApprove: () => void;
  onReject: () => void;
  onStartEdit: () => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
}) {
  const [showEvidence, setShowEvidence] = useState(false);
  const statusBadge =
    item.status === 'user_approved'
      ? { text: '承認済', cls: 'bg-emerald-100 text-emerald-700' }
      : item.status === 'user_modified'
        ? { text: '修正済', cls: 'bg-blue-100 text-blue-700' }
        : { text: 'AI仮説', cls: 'bg-amber-100 text-amber-700' };

  return (
    <div className="p-4 space-y-2">
      <div className="flex items-start gap-2">
        <span className={`text-[10px] px-2 py-0.5 rounded ${statusBadge.cls} shrink-0 mt-0.5`}>
          {statusBadge.text}
        </span>
        <span className="text-[10px] text-gray-400 shrink-0 mt-1">
          確信度 {Math.round(item.confidence * 100)}%
        </span>
      </div>

      {isEditing ? (
        <div className="space-y-2">
          <textarea
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            className="w-full p-2 border border-gray-200 rounded text-sm"
            rows={3}
          />
          <div className="flex gap-2">
            <button onClick={onSaveEdit} className="px-3 py-1 bg-navy-900 text-white rounded text-xs">保存</button>
            <button onClick={onCancelEdit} className="px-3 py-1 bg-gray-100 text-gray-700 rounded text-xs">キャンセル</button>
          </div>
        </div>
      ) : (
        <div className="text-sm text-gray-800 leading-relaxed">{item.content}</div>
      )}

      {!isEditing && (
        <div className="flex gap-2 flex-wrap pt-1">
          {item.status === 'ai_suggestion' && (
            <>
              <button onClick={onApprove} className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-50 text-emerald-700 rounded text-xs">
                <Check size={12} /> 承認
              </button>
              <button onClick={onStartEdit} className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-700 rounded text-xs">
                <Edit3 size={12} /> 修正
              </button>
              <button onClick={onReject} className="inline-flex items-center gap-1 px-2 py-1 bg-rose-50 text-rose-700 rounded text-xs">
                <X size={12} /> 却下
              </button>
            </>
          )}
          {(item.status === 'user_approved' || item.status === 'user_modified') && (
            <>
              <button onClick={onStartEdit} className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-700 rounded text-xs">
                <Edit3 size={12} /> 再修正
              </button>
              <button onClick={onReject} className="inline-flex items-center gap-1 px-2 py-1 bg-rose-50 text-rose-700 rounded text-xs">
                <X size={12} /> 削除
              </button>
            </>
          )}
          {item.evidence.length > 0 && (
            <button
              onClick={() => setShowEvidence(!showEvidence)}
              className="inline-flex items-center gap-1 px-2 py-1 bg-gray-50 text-gray-600 rounded text-xs ml-auto"
            >
              <BookOpen size={12} /> 根拠 ({item.evidence.length})
            </button>
          )}
        </div>
      )}

      {showEvidence && item.evidence.length > 0 && (
        <div className="mt-2 space-y-1 bg-gray-50 p-2 rounded text-xs">
          {item.evidence.map((ev, i) => {
            const entry = entries.find((e) => e.id === ev.entryId);
            return (
              <div key={i} className="border-l-2 border-gray-300 pl-2">
                <div className="text-gray-400">{ev.date?.slice(0, 10)}</div>
                <div className="text-gray-700">{ev.excerpt}</div>
                {entry && <div className="text-[10px] text-gray-400 mt-0.5">(原文より抜粋)</div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
