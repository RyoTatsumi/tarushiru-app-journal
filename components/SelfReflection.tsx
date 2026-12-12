'use client';

import React, { useState } from 'react';
import { UserProfile, JournalEntry, Goal } from '@/types';
import { generateSelfDialogue, generateLifeStory, DialogueMode, LifeStoryTone } from '@/lib/aiService';
import { useToast } from '@/components/Toast';
import { Sparkles, Loader2, Clock, Rewind, FastForward, BookOpen, Download } from 'lucide-react';

interface Props {
  profile: UserProfile | null;
  entries: JournalEntry[];
  goals: Goal[];
}

type Panel = 'past' | 'future' | 'story' | null;

export const SelfReflection: React.FC<Props> = ({ profile, entries, goals }) => {
  const { showToast } = useToast();
  const [openPanel, setOpenPanel] = useState<Panel>(null);

  // Self dialogue state
  const [dialogueMode, setDialogueMode] = useState<DialogueMode>('past_to_now');
  const [yearsAgo, setYearsAgo] = useState(1);
  const [yearsAhead, setYearsAhead] = useState(10);
  const [dialogueResult, setDialogueResult] = useState<string | null>(null);
  const [isDialoguing, setIsDialoguing] = useState(false);

  // Life story state
  const [storyTone, setStoryTone] = useState<LifeStoryTone>('novel');
  const [storyResult, setStoryResult] = useState<string | null>(null);
  const [isGeneratingStory, setIsGeneratingStory] = useState(false);

  const handleDialogue = async () => {
    if (!profile) {
      showToast('プロフィールを入力してください', 'error');
      return;
    }
    setIsDialoguing(true);
    setDialogueResult(null);
    try {
      const result = await generateSelfDialogue(
        dialogueMode,
        profile,
        entries,
        goals,
        yearsAgo,
        yearsAhead
      );
      setDialogueResult(result);
    } catch {
      showToast('手紙の生成に失敗しました', 'error');
    } finally {
      setIsDialoguing(false);
    }
  };

  const handleStory = async () => {
    if (!profile) {
      showToast('プロフィールを入力してください', 'error');
      return;
    }
    setIsGeneratingStory(true);
    setStoryResult(null);
    try {
      const result = await generateLifeStory(profile, entries, goals, storyTone);
      setStoryResult(result);
    } catch {
      showToast('ライフストーリー生成に失敗しました', 'error');
    } finally {
      setIsGeneratingStory(false);
    }
  };

  const downloadStory = () => {
    if (!storyResult) return;
    const title = `${profile?.name || 'あなた'}の人生の物語`;
    const content = `# ${title}\n\n生成日: ${new Date().toLocaleDateString('ja-JP')}\n\n---\n\n${storyResult}`;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `life_story_${new Date().toISOString().split('T')[0]}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-gradient-to-br from-amber-50 via-rose-50 to-indigo-50 p-5 rounded-2xl border border-rose-100 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-navy-900 flex items-center">
            <Sparkles size={16} className="mr-2 text-rose-500"/>
            AI内省ツール
          </h3>
          <p className="text-[10px] text-gray-500 mt-0.5">過去・未来の自分との対話、そして人生を物語として読む</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          onClick={() => setOpenPanel(openPanel === 'past' ? null : 'past')}
          className={`p-3 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center transition-all ${
            openPanel === 'past' ? 'bg-amber-500 text-white shadow-md' : 'bg-white text-amber-700 border border-amber-200 hover:bg-amber-50'
          }`}
        >
          <Rewind size={16} className="mb-1"/>
          <span>過去の自分と</span>
        </button>
        <button
          onClick={() => setOpenPanel(openPanel === 'future' ? null : 'future')}
          className={`p-3 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center transition-all ${
            openPanel === 'future' ? 'bg-indigo-500 text-white shadow-md' : 'bg-white text-indigo-700 border border-indigo-200 hover:bg-indigo-50'
          }`}
        >
          <FastForward size={16} className="mb-1"/>
          <span>未来の自分と</span>
        </button>
        <button
          onClick={() => setOpenPanel(openPanel === 'story' ? null : 'story')}
          className={`p-3 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center transition-all ${
            openPanel === 'story' ? 'bg-rose-500 text-white shadow-md' : 'bg-white text-rose-700 border border-rose-200 hover:bg-rose-50'
          }`}
        >
          <BookOpen size={16} className="mb-1"/>
          <span>人生の物語</span>
        </button>
      </div>

      {/* Past self dialogue */}
      {openPanel === 'past' && (
        <div className="bg-white p-4 rounded-xl border border-amber-100 space-y-3 animate-in slide-in-from-top-1">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setDialogueMode('past_to_now')}
              className={`flex-1 py-2 rounded-lg text-[11px] font-bold ${dialogueMode === 'past_to_now' ? 'bg-amber-500 text-white' : 'bg-amber-50 text-amber-700'}`}
            >
              過去→今へ手紙
            </button>
            <button
              onClick={() => setDialogueMode('now_to_past')}
              className={`flex-1 py-2 rounded-lg text-[11px] font-bold ${dialogueMode === 'now_to_past' ? 'bg-amber-500 text-white' : 'bg-amber-50 text-amber-700'}`}
            >
              今→過去へ手紙
            </button>
          </div>
          <div className="flex items-center space-x-2">
            <Clock size={14} className="text-amber-600"/>
            <label className="text-[11px] text-gray-600">何年前の自分？</label>
            <input
              type="number"
              min="1"
              max="30"
              value={yearsAgo}
              onChange={e => setYearsAgo(Math.max(1, Math.min(30, parseInt(e.target.value) || 1)))}
              className="w-16 px-2 py-1 bg-amber-50 rounded text-sm border border-amber-200"
            />
            <span className="text-[11px] text-gray-500">年前</span>
          </div>
          <button
            onClick={handleDialogue}
            disabled={isDialoguing}
            className="w-full bg-amber-500 text-white py-2.5 rounded-xl text-xs font-bold hover:bg-amber-600 disabled:opacity-50 flex items-center justify-center space-x-2"
          >
            {isDialoguing ? <Loader2 className="animate-spin" size={14}/> : <Sparkles size={14}/>}
            <span>手紙を生成</span>
          </button>
          {dialogueResult && (
            <div className="mt-2 p-4 bg-amber-50/50 rounded-xl border border-amber-100">
              <div className="text-xs text-gray-700 whitespace-pre-wrap leading-relaxed">{dialogueResult}</div>
            </div>
          )}
        </div>
      )}

      {/* Future self dialogue */}
      {openPanel === 'future' && (
        <div className="bg-white p-4 rounded-xl border border-indigo-100 space-y-3 animate-in slide-in-from-top-1">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setDialogueMode('future_to_now')}
              className={`flex-1 py-2 rounded-lg text-[11px] font-bold ${dialogueMode === 'future_to_now' ? 'bg-indigo-500 text-white' : 'bg-indigo-50 text-indigo-700'}`}
            >
              未来→今へ手紙
            </button>
            <button
              onClick={() => setDialogueMode('now_to_future')}
              className={`flex-1 py-2 rounded-lg text-[11px] font-bold ${dialogueMode === 'now_to_future' ? 'bg-indigo-500 text-white' : 'bg-indigo-50 text-indigo-700'}`}
            >
              今→未来へ手紙
            </button>
          </div>
          <div className="flex items-center space-x-2">
            <Clock size={14} className="text-indigo-600"/>
            <label className="text-[11px] text-gray-600">何年後の自分？</label>
            <input
              type="number"
              min="1"
              max="50"
              value={yearsAhead}
              onChange={e => setYearsAhead(Math.max(1, Math.min(50, parseInt(e.target.value) || 10)))}
              className="w-16 px-2 py-1 bg-indigo-50 rounded text-sm border border-indigo-200"
            />
            <span className="text-[11px] text-gray-500">年後</span>
          </div>
          <button
            onClick={handleDialogue}
            disabled={isDialoguing}
            className="w-full bg-indigo-500 text-white py-2.5 rounded-xl text-xs font-bold hover:bg-indigo-600 disabled:opacity-50 flex items-center justify-center space-x-2"
          >
            {isDialoguing ? <Loader2 className="animate-spin" size={14}/> : <Sparkles size={14}/>}
            <span>手紙を生成</span>
          </button>
          {dialogueResult && (
            <div className="mt-2 p-4 bg-indigo-50/50 rounded-xl border border-indigo-100">
              <div className="text-xs text-gray-700 whitespace-pre-wrap leading-relaxed">{dialogueResult}</div>
            </div>
          )}
        </div>
      )}

      {/* Life story */}
      {openPanel === 'story' && (
        <div className="bg-white p-4 rounded-xl border border-rose-100 space-y-3 animate-in slide-in-from-top-1">
          <label className="text-[11px] font-bold text-gray-500 block">語り口を選ぶ</label>
          <div className="grid grid-cols-4 gap-1">
            {(['novel', 'documentary', 'myth', 'warm'] as LifeStoryTone[]).map(t => {
              const labels: Record<LifeStoryTone, string> = { novel: '小説', documentary: 'ドキュメ', myth: '神話', warm: '温かい' };
              return (
                <button
                  key={t}
                  onClick={() => setStoryTone(t)}
                  className={`py-1.5 rounded-lg text-[10px] font-bold ${storyTone === t ? 'bg-rose-500 text-white' : 'bg-rose-50 text-rose-700'}`}
                >
                  {labels[t]}
                </button>
              );
            })}
          </div>
          <p className="text-[10px] text-gray-500">
            プロフィール・経歴・日記（{entries.length}件）から、章立てされた人生の物語を生成します。
          </p>
          <button
            onClick={handleStory}
            disabled={isGeneratingStory}
            className="w-full bg-rose-500 text-white py-2.5 rounded-xl text-xs font-bold hover:bg-rose-600 disabled:opacity-50 flex items-center justify-center space-x-2"
          >
            {isGeneratingStory ? <Loader2 className="animate-spin" size={14}/> : <BookOpen size={14}/>}
            <span>物語を紡ぐ</span>
          </button>
          {storyResult && (
            <div className="mt-2 space-y-2">
              <div className="p-4 bg-rose-50/50 rounded-xl border border-rose-100 max-h-[500px] overflow-y-auto">
                <div className="text-xs text-gray-700 whitespace-pre-wrap leading-relaxed prose prose-sm max-w-none">
                  {storyResult}
                </div>
              </div>
              <button
                onClick={downloadStory}
                className="w-full bg-white border border-rose-200 text-rose-700 py-2 rounded-xl text-xs font-bold flex items-center justify-center space-x-2 hover:bg-rose-50"
              >
                <Download size={14}/>
                <span>Markdownで保存</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
