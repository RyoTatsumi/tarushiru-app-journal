'use client';

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { JournalEntry, UserProfile, Goal, AIMemory, FocusTag, FocusTagData } from '@/types';
import { analyzeJournalEntry, analyzeJournalTrends, generateWeeklyReport, suggestTags, detectPatterns, PatternAlert, PatternInsight } from '@/lib/aiService';
import { useToast } from '@/components/Toast';
import { Loader2, Sparkles, Calendar, Tag, BarChart2, List, Edit2, Check, X as XIcon, Quote, Clock, Trash2, Bookmark, BookmarkCheck, MessageCircle, Lightbulb, Search, Sun, Moon, Heart, Filter, RefreshCw, Compass, Activity, Briefcase, Target, Users, BookOpen, DollarSign, Download, Mic, MicOff } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { EmotionHeatmap } from '@/components/EmotionHeatmap';

interface JournalProps {
  entries: JournalEntry[];
  onAddEntry: (entry: JournalEntry) => void;
  onUpdateEntry: (entry: JournalEntry) => void;
  onDeleteEntry: (id: string) => void;
  profile: UserProfile | null;
  goals: Goal[];
  aiMemory?: AIMemory;
}

type TabMode = 'list' | 'analysis';
type Timeframe = '1m' | '3m' | '6m' | '1y' | '2y';

const TIMEFRAME_LABELS: Record<Timeframe, string> = {
  '1m': '1ヶ月', '3m': '3ヶ月', '6m': '6ヶ月', '1y': '1年', '2y': '2年'
};

const WRITING_PROMPTS = [
  '今日、一番印象に残った瞬間は？',
  '今の気持ちを一言で表すと？',
  '最近、自分を褒めたいことは？',
  '今、頭の中にあるモヤモヤは何？',
  '今日、感謝したいことはある？',
  '最近の「小さな幸せ」は？',
  '今、挑戦していることは？',
  '心に残っている会話はある？',
];

const DRAFT_KEY = 'tarushiru_journal_draft';

// A3: Journal Templates
const JOURNAL_TEMPLATES: { id: string; label: string; icon: React.ElementType; placeholder: string }[] = [
  { id: 'free', label: '自由記述', icon: Edit2, placeholder: '今の気持ちや出来事を自由に書いてください...' },
  { id: 'morning', label: '朝日記', icon: Sun, placeholder: '今日の目標・やりたいこと・体調は？\n\n今日の目標:\n体調:\n意識したいこと:' },
  { id: 'evening', label: '夜日記', icon: Moon, placeholder: '今日あったこと・感じたこと・明日への一言\n\n今日のハイライト:\n感じたこと:\n明日の自分へ:' },
  { id: 'gratitude', label: '感謝日記', icon: Heart, placeholder: '今日感謝したいこと3つ\n\n1. \n2. \n3. \nなぜ感謝したいか:' },
];

// Focus Tags
const FOCUS_TAGS: { id: FocusTag; label: string; icon: React.ElementType; color: string }[] = [
  { id: 'health', label: '健康', icon: Activity, color: '#22c55e' },
  { id: 'beauty', label: '美容', icon: Sparkles, color: '#f472b6' },
  { id: 'career', label: 'キャリア', icon: Briefcase, color: '#3b82f6' },
  { id: 'goals', label: '目標', icon: Target, color: '#f59e0b' },
  { id: 'values', label: '価値観', icon: Compass, color: '#8b5cf6' },
  { id: 'relationships', label: '人間関係', icon: Users, color: '#ec4899' },
  { id: 'finance', label: 'お金', icon: DollarSign, color: '#10b981' },
  { id: 'learning', label: '学び', icon: BookOpen, color: '#6366f1' },
  { id: 'mindfulness', label: 'マインドフルネス', icon: Heart, color: '#14b8a6' },
];

const LEVEL_LABELS_5: Record<string, string[]> = {
  health: ['不調', 'やや不調', '普通', '良好', '絶好調'],
  beauty: ['荒れ気味', 'やや不調', '普通', '好調', '絶好調'],
  values: ['ずれている', 'やや', 'まあまあ', '近い', 'ぴったり'],
  finance: ['不安', 'やや不安', '普通', '安心', 'とても安心'],
  mindfulness: ['乱れ', 'やや乱れ', '普通', '穏やか', 'とても穏やか'],
};

// Expanded Emotion Display: full 35 sub-emotions
const SUB_EMOTION_LABELS: Record<string, string> = {
  fulfillment: '充実', gratitude: '感謝', pride: '誇り', relief: '安堵', love: '愛情', contentment: '満足',
  hope: '希望', curiosity: '好奇心', determination: '決意',
  loneliness: '孤独', nostalgia: '懐かしさ', disappointment: '失望',
  frustration: 'もどかしさ', irritation: '苛立ち', envy: '嫉妬',
  overwhelm: '圧倒', confusion: '迷い', guilt: '罪悪感', vulnerability: '不安定',
  boredom: '退屈', shame: '恥',
  empathy: '共感', self_compassion: '自己慈悲', awe: '畏敬',
  playfulness: '遊び心', serenity: '静けさ', restlessness: '焦り',
  melancholy: '物悲しさ', inspiration: '触発', acceptance: '受容',
  resistance: '抵抗', regret: '後悔', liberation: '解放感', exhaustion: '疲弊',
};

// Expanded 8 primary emotions
const EMOTION_LABELS: Record<string, string> = {
  joy: '喜び', anger: '怒り', sadness: '悲しみ', anxiety: '不安', calm: '穏やか',
  excitement: 'ワクワク', trust: '安心', surprise: '驚き',
};

const EMOTION_COLORS: Record<string, string> = {
  joy: '#facc15', anger: '#f87171', sadness: '#94a3b8', anxiety: '#c084fc', calm: '#93c5fd',
  excitement: '#fb923c', trust: '#34d399', surprise: '#f472b6',
};

export const Journal: React.FC<JournalProps> = ({ entries, onAddEntry, onUpdateEntry, onDeleteEntry, profile, goals, aiMemory }) => {
  const { showToast, showConfirm } = useToast();
  const [mode, setMode] = useState<TabMode>('list');
  const [content, setContent] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [trendReport, setTrendReport] = useState<string | null>(null);
  const [isGeneratingTrend, setIsGeneratingTrend] = useState(false);
  const [reportTimeframe, setReportTimeframe] = useState<Timeframe>('1m');

  // Weekly report
  const [weeklyReport, setWeeklyReport] = useState<string | null>(null);
  const [isGeneratingWeekly, setIsGeneratingWeekly] = useState(false);

  // Pattern alerts
  const [patternAlerts, setPatternAlerts] = useState<PatternAlert[]>([]);
  const [patternInsights, setPatternInsights] = useState<PatternInsight[]>([]);
  const [isDetectingPatterns, setIsDetectingPatterns] = useState(false);

  // Smart tag suggestions
  const [suggestedTags, setSuggestedTags] = useState<string[]>([]);
  const suggestTagsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Voice input state
  const [isRecording, setIsRecording] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SR) {
      setVoiceSupported(true);
      const recognition = new SR();
      recognition.lang = 'ja-JP';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognitionRef.current = recognition;
    }
  }, []);

  const toggleVoiceInput = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) {
      showToast('このブラウザは音声入力に対応していません', 'error');
      return;
    }
    if (isRecording) {
      recognition.stop();
      setIsRecording(false);
      return;
    }

    let baseContent = content;
    let finalTranscript = '';

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interim += transcript;
        }
      }
      const separator = baseContent && !baseContent.endsWith('\n') ? '\n' : '';
      setContent(baseContent + separator + finalTranscript + interim);
    };

    recognition.onend = () => {
      if (finalTranscript) {
        baseContent = baseContent + (baseContent && !baseContent.endsWith('\n') ? '\n' : '') + finalTranscript;
      }
      setIsRecording(false);
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      setIsRecording(false);
      if (event.error === 'not-allowed') {
        showToast('マイクへのアクセスを許可してください', 'error');
      } else if (event.error !== 'no-speech') {
        showToast('音声認識でエラーが発生しました', 'error');
      }
    };

    try {
      recognition.start();
      setIsRecording(true);
      showToast('話してください...', 'info');
    } catch (e) {
      console.error(e);
      setIsRecording(false);
    }
  }, [isRecording, content, showToast]);

  // Re-analysis state
  const [isReanalyzing, setIsReanalyzing] = useState(false);
  const [reanalysisProgress, setReanalysisProgress] = useState({ done: 0, total: 0 });

  // Edit State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editDate, setEditDate] = useState('');

  // A3: Template state
  const [selectedTemplate, setSelectedTemplate] = useState('free');

  // Focus Tags state
  const [selectedFocusTags, setSelectedFocusTags] = useState<FocusTag[]>([]);
  const [focusInputs, setFocusInputs] = useState<Partial<FocusTagData>>({});

  // Writing prompt
  const [writingPrompt] = useState(() => WRITING_PROMPTS[Math.floor(Math.random() * WRITING_PROMPTS.length)]);

  // Life reflection question from a recent entry (shown as a writing topic)
  const latestLifeQuestion = useMemo(() => {
    // Find the most recent entry that has a lifeReflectionQuestion
    const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));
    for (const entry of sorted) {
      if (entry.analysis?.lifeReflectionQuestion) {
        return entry.analysis.lifeReflectionQuestion;
      }
    }
    return null;
  }, [entries]);

  // A1: Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTheme, setFilterTheme] = useState<string | null>(null);
  const [filterEmotion, setFilterEmotion] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  // A1: Available themes from all entries
  const availableThemes = useMemo(() =>
    [...new Set(entries.flatMap(e => e.analysis?.themes || []))].sort(),
    [entries]
  );

  // A1: Filtered entries
  const filteredEntries = useMemo(() => {
    return entries.filter(entry => {
      // Search query filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        if (!entry.content.toLowerCase().includes(query)) return false;
      }
      // Theme filter
      if (filterTheme) {
        if (!entry.analysis?.themes?.includes(filterTheme)) return false;
      }
      // Emotion filter: match if the specified emotion is the dominant one
      if (filterEmotion) {
        if (!entry.analysis?.emotions) return false;
        const emotions = entry.analysis.emotions as unknown as Record<string, number>;
        const dominantEmotion = Object.entries(emotions)
          .sort(([, a], [, b]) => (b as number) - (a as number))[0];
        if (!dominantEmotion || dominantEmotion[0] !== filterEmotion) return false;
      }
      return true;
    });
  }, [entries, searchQuery, filterTheme, filterEmotion]);

  // Focus Tag helpers
  const toggleFocusTag = (tag: FocusTag) => {
    setSelectedFocusTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  const updateFocusInput = (tag: FocusTag, field: string, value: unknown) => {
    setFocusInputs(prev => ({
      ...prev,
      [tag]: { ...(prev[tag as keyof typeof prev] as Record<string, unknown> || {}), [field]: value },
    }));
  };

  const hasActiveFilters = searchQuery || filterTheme || filterEmotion;

  const clearFilters = () => {
    setSearchQuery('');
    setFilterTheme(null);
    setFilterEmotion(null);
  };

  // Load draft from localStorage (supports both old string and new object format)
  useEffect(() => {
    const draft = localStorage.getItem(DRAFT_KEY);
    if (draft) {
      try {
        const parsed = JSON.parse(draft);
        if (typeof parsed === 'object' && parsed.content !== undefined) {
          setContent(parsed.content || '');
          if (parsed.focusTags) setSelectedFocusTags(parsed.focusTags);
          if (parsed.focusInputs) setFocusInputs(parsed.focusInputs);
        } else {
          setContent(draft);
        }
      } catch {
        setContent(draft);
      }
    }
  }, []);

  // Save draft
  const saveDraft = useCallback((text: string) => {
    if (text.trim()) {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ content: text, focusTags: selectedFocusTags, focusInputs }));
    } else {
      localStorage.removeItem(DRAFT_KEY);
    }
  }, [selectedFocusTags, focusInputs]);

  // Auto-resize textarea
  const autoResize = useCallback(() => {
    const ta = textareaRef.current;
    if (ta) {
      ta.style.height = 'auto';
      ta.style.height = Math.min(ta.scrollHeight, 300) + 'px';
    }
  }, []);

  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setContent(value);
    saveDraft(value);
    autoResize();

    // Debounced smart tag suggestion
    if (suggestTagsTimerRef.current) clearTimeout(suggestTagsTimerRef.current);
    if (value.length >= 60) {
      suggestTagsTimerRef.current = setTimeout(async () => {
        const tags = await suggestTags(value);
        // Hide tags already selected
        const newOnes = tags.filter(t => !selectedFocusTags.includes(t as FocusTag));
        setSuggestedTags(newOnes);
      }, 1500);
    } else {
      setSuggestedTags([]);
    }
  };

  // Continuous emotionData: fill missing days with carried-forward values
  const emotionData = useMemo(() => {
    const analyzed = entries
      .filter(e => e.analysis && e.analysis.emotions)
      .map(e => ({
        dateStr: e.date.split('T')[0],
        emotions: e.analysis!.emotions,
      }))
      .sort((a, b) => a.dateStr.localeCompare(b.dateStr));

    if (analyzed.length === 0) return [];

    const result: { date: string; joy: number; anxiety: number; calm: number; excitement: number; trust: number }[] = [];
    const now = new Date();
    now.setHours(23, 59, 59, 999);
    const start = new Date(now);
    start.setDate(start.getDate() - 13);
    start.setHours(0, 0, 0, 0);

    let lastKnown: typeof analyzed[0]['emotions'] | null = null;

    // Pre-fill with any data before the 14-day window
    const priorEntries = analyzed.filter(e => e.dateStr < start.toISOString().split('T')[0]);
    if (priorEntries.length > 0) {
      lastKnown = priorEntries[priorEntries.length - 1].emotions;
    }

    for (let d = new Date(start); d <= now; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];
      const dayEntry = analyzed.find(e => e.dateStr === dateStr);

      if (dayEntry) {
        lastKnown = dayEntry.emotions;
      }

      if (lastKnown) {
        result.push({
          date: `${d.getMonth() + 1}/${d.getDate()}`,
          joy: lastKnown.joy || 0,
          anxiety: lastKnown.anxiety || 0,
          calm: lastKnown.calm || 0,
          excitement: (lastKnown as any)?.excitement || 0,
          trust: (lastKnown as any)?.trust || 0,
        });
      }
    }

    return result;
  }, [entries]);

  // Focus Tag Trend Data: sleep hours, health status, skin condition, mindfulness mood etc.
  const focusTagTrendData = useMemo(() => {
    const entriesWithFocus = entries
      .filter(e => e.focusTags?.selectedTags?.length)
      .sort((a, b) => a.date.localeCompare(b.date));

    if (entriesWithFocus.length === 0) return null;

    const data = entriesWithFocus.map(e => {
      const d = new Date(e.date);
      const dateLabel = `${d.getMonth() + 1}/${d.getDate()}`;
      return {
        date: dateLabel,
        fullDate: e.date,
        sleepHours: e.focusTags?.health?.sleepHours ?? null,
        healthStatus: e.focusTags?.health?.healthStatus ?? null,
        skinCondition: e.focusTags?.beauty?.skinCondition ?? null,
        valuesAlignment: e.focusTags?.values?.alignment ?? null,
        financialMood: e.focusTags?.finance?.financialMood ?? null,
        mindfulnessMood: e.focusTags?.mindfulness?.mood ?? null,
      };
    });

    // Check which metrics actually have data
    const hasSleep = data.some(d => d.sleepHours !== null);
    const hasHealth = data.some(d => d.healthStatus !== null);
    const hasSkin = data.some(d => d.skinCondition !== null);
    const hasValues = data.some(d => d.valuesAlignment !== null);
    const hasFinance = data.some(d => d.financialMood !== null);
    const hasMindfulness = data.some(d => d.mindfulnessMood !== null);

    const hasAnyData = hasSleep || hasHealth || hasSkin || hasValues || hasFinance || hasMindfulness;
    if (!hasAnyData) return null;

    return { data, hasSleep, hasHealth, hasSkin, hasValues, hasFinance, hasMindfulness };
  }, [entries]);

  const handleSubmit = async () => {
    if (!content.trim()) return;

    setIsAnalyzing(true);
    try {
      const recentEntries = entries.slice(-5);
      const focusTagData: FocusTagData | undefined = selectedFocusTags.length > 0
        ? { selectedTags: selectedFocusTags, ...focusInputs } as FocusTagData
        : undefined;

      const analysis = await analyzeJournalEntry(content, profile, recentEntries, goals, aiMemory, focusTagData);
      const newEntry: JournalEntry = {
        id: Date.now().toString(),
        date: new Date().toISOString(),
        content,
        focusTags: focusTagData,
        analysis,
        aiComment: analysis.aiComment
      };

      onAddEntry(newEntry);
      setContent('');
      setSelectedFocusTags([]);
      setFocusInputs({});
      localStorage.removeItem(DRAFT_KEY);
      showToast('日記を保存しました', 'success');
    } catch {
      showToast('分析に失敗しました。もう一度お試しください。', 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const startEdit = (entry: JournalEntry) => {
    setEditingId(entry.id);
    setEditContent(entry.content);
    const d = new Date(entry.date);
    const formattedDate = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setEditDate(formattedDate);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditContent('');
    setEditDate('');
  };

  const saveEdit = () => {
    if (!editingId) return;
    const updatedEntry = entries.find(e => e.id === editingId);
    if (updatedEntry) {
      const modified: JournalEntry = {
        ...updatedEntry,
        content: editContent,
        date: new Date(editDate).toISOString()
      };
      onUpdateEntry(modified);
      showToast('日記を更新しました', 'success');
    }
    cancelEdit();
  };

  const handleDelete = (id: string) => {
    showConfirm({
      message: 'この日記を削除しますか？一度削除すると元に戻せません。',
      confirmLabel: '削除する',
      onConfirm: () => {
        onDeleteEntry(id);
        if (editingId === id) cancelEdit();
        showToast('日記を削除しました', 'info');
      }
    });
  };

  const toggleBookmark = (entry: JournalEntry) => {
    onUpdateEntry({ ...entry, bookmarked: !entry.bookmarked });
    showToast(entry.bookmarked ? 'ブックマークを解除しました' : 'AIコメントをブックマークしました', 'success');
  };

  const handleGenerateTrend = async () => {
    setIsGeneratingTrend(true);
    try {
      const now = new Date();
      const monthsMap: Record<Timeframe, number> = { '1m': 1, '3m': 3, '6m': 6, '1y': 12, '2y': 24 };
      const cutoffDate = new Date();
      cutoffDate.setMonth(now.getMonth() - monthsMap[reportTimeframe]);

      const filteredEntries = entries.filter(e => new Date(e.date) >= cutoffDate);

      if (filteredEntries.length === 0) {
        showToast('この期間に日記データがありません。', 'info');
        return;
      }

      const report = await analyzeJournalTrends(filteredEntries, profile, TIMEFRAME_LABELS[reportTimeframe]);
      setTrendReport(report);
    } catch {
      showToast('傾向分析に失敗しました。', 'error');
    } finally {
      setIsGeneratingTrend(false);
    }
  };

  const handleDetectPatterns = async () => {
    if (entries.length < 7) {
      showToast('パターン検出には7件以上の日記が必要です', 'info');
      return;
    }
    setIsDetectingPatterns(true);
    try {
      const result = await detectPatterns(entries, profile);
      setPatternAlerts(result.alerts);
      setPatternInsights(result.insights);
      if (result.alerts.length === 0 && result.insights.length === 0) {
        showToast('特筆すべきパターンは見つかりませんでした', 'info');
      }
    } catch {
      showToast('パターン検出に失敗しました', 'error');
    } finally {
      setIsDetectingPatterns(false);
    }
  };

  const handleGenerateWeekly = async () => {
    setIsGeneratingWeekly(true);
    setWeeklyReport(null);
    try {
      const now = new Date();
      const weekAgo = new Date();
      weekAgo.setDate(now.getDate() - 7);
      const weekEntries = entries.filter(e => new Date(e.date) >= weekAgo);

      if (weekEntries.length === 0) {
        showToast('直近7日に日記データがありません。', 'info');
        setIsGeneratingWeekly(false);
        return;
      }

      const weekLabel = `${weekAgo.toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' })} - ${now.toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' })}`;
      const report = await generateWeeklyReport(weekEntries, profile, goals, weekLabel);
      setWeeklyReport(report);
    } catch {
      showToast('週次レポート生成に失敗しました。', 'error');
    } finally {
      setIsGeneratingWeekly(false);
    }
  };

  // Count entries needing re-analysis (missing new emotion fields)
  const entriesNeedingReanalysis = useMemo(() => {
    return entries.filter(e => {
      if (!e.analysis?.emotions) return true;
      const emotions = e.analysis.emotions as any;
      return emotions.excitement === undefined || emotions.trust === undefined || emotions.surprise === undefined;
    });
  }, [entries]);

  const handleReanalyze = async () => {
    const toReanalyze = entriesNeedingReanalysis;
    if (toReanalyze.length === 0) return;

    setIsReanalyzing(true);
    setReanalysisProgress({ done: 0, total: toReanalyze.length });

    for (let i = 0; i < toReanalyze.length; i++) {
      try {
        const entry = toReanalyze[i];
        const recentEntries = entries
          .filter(e => e.date < entry.date)
          .slice(-3);
        const analysis = await analyzeJournalEntry(entry.content, profile, recentEntries, goals, aiMemory);
        // Keep original date/content/bookmarked, update analysis + aiComment
        onUpdateEntry({
          ...entry,
          analysis,
          aiComment: analysis.aiComment || entry.aiComment,
        });
        setReanalysisProgress({ done: i + 1, total: toReanalyze.length });
        // Small delay to avoid rate limiting
        if (i < toReanalyze.length - 1) {
          await new Promise(r => setTimeout(r, 1000));
        }
      } catch {
        // Continue with next entry on error
        setReanalysisProgress(prev => ({ ...prev, done: prev.done + 1 }));
      }
    }

    setIsReanalyzing(false);
    showToast(`${toReanalyze.length}件の日記を再分析しました`, 'success');
  };

  // Export all journal data as text file
  const handleExportAllData = () => {
    const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
    const focusTagLabels: Record<string, string> = {
      health: '健康', beauty: '美容', career: 'キャリア', goals: '目標',
      values: '価値観', relationships: '人間関係', finance: 'お金',
      learning: '学び', mindfulness: 'マインドフルネス',
    };

    const lines: string[] = [
      '====================================',
      'TARUSHIRU JOURNAL — 人生の記録',
      '====================================',
      `エクスポート日時: ${new Date().toLocaleString('ja-JP')}`,
      `総エントリー数: ${sorted.length}件`,
      '',
    ];

    // Profile summary if available
    if (profile) {
      lines.push('--- プロフィール ---');
      if (profile.name) lines.push(`名前: ${profile.name}`);
      if (profile.mbti) lines.push(`MBTI: ${profile.mbti}`);
      if (profile.strengths?.length) lines.push(`強み: ${profile.strengths.join(', ')}`);
      if (profile.values) lines.push(`価値観: ${profile.values}`);
      if (profile.lifePhilosophy) lines.push(`人生哲学: ${profile.lifePhilosophy}`);
      lines.push('');
    }

    // Goals
    if (goals.length > 0) {
      lines.push('--- 目標 ---');
      for (const g of goals) {
        lines.push(`[${g.category}] ${g.title} (${g.progress}%)${g.description ? ` — ${g.description}` : ''}`);
      }
      lines.push('');
    }

    lines.push('====================================');
    lines.push('日記エントリー');
    lines.push('====================================');
    lines.push('');

    for (const entry of sorted) {
      const d = new Date(entry.date);
      const dateStr = d.toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
      lines.push(`■ ${dateStr}`);
      lines.push('------------------------------------');
      lines.push(entry.content);

      // Focus tags
      if (entry.focusTags?.selectedTags?.length) {
        lines.push('');
        lines.push(`フォーカス: ${entry.focusTags.selectedTags.map(t => focusTagLabels[t] || t).join(', ')}`);
        // Structured data
        const ft = entry.focusTags;
        if (ft.health) {
          const parts: string[] = [];
          if (ft.health.sleepHours !== undefined) parts.push(`睡眠${ft.health.sleepHours}時間`);
          if (ft.health.healthStatus) parts.push(`体調${ft.health.healthStatus}/5`);
          if (ft.health.exercise) parts.push(`運動: ${ft.health.exercise}`);
          if (parts.length) lines.push(`  健康: ${parts.join(' / ')}`);
        }
        if (ft.beauty) {
          const parts: string[] = [];
          if (ft.beauty.skinCondition) parts.push(`肌${ft.beauty.skinCondition}/5`);
          if (ft.beauty.beautyRoutine) parts.push(`ケア: ${ft.beauty.beautyRoutine}`);
          if (ft.beauty.concerns) parts.push(`気になる点: ${ft.beauty.concerns}`);
          if (parts.length) lines.push(`  美容: ${parts.join(' / ')}`);
        }
        if (ft.career) {
          if (ft.career.achievements) lines.push(`  キャリア成果: ${ft.career.achievements}`);
          if (ft.career.challenges) lines.push(`  キャリア課題: ${ft.career.challenges}`);
          if (ft.career.learnings) lines.push(`  キャリア学び: ${ft.career.learnings}`);
        }
      }

      // Analysis
      if (entry.analysis) {
        lines.push('');
        if (entry.analysis.themes?.length) {
          lines.push(`テーマ: ${entry.analysis.themes.join(', ')}`);
        }
        if (entry.analysis.emotions) {
          const emo = entry.analysis.emotions;
          const top = Object.entries(emo)
            .filter(([, v]) => (v as number) > 0.2)
            .sort(([, a], [, b]) => (b as number) - (a as number))
            .map(([k, v]) => `${EMOTION_LABELS[k] || k}(${((v as number) * 10).toFixed(0)})`)
            .join(', ');
          if (top) lines.push(`感情: ${top}`);
        }
        if (entry.analysis.subEmotions) {
          const sub = Object.entries(entry.analysis.subEmotions)
            .filter(([, v]) => (v as number) >= 0.3)
            .sort(([, a], [, b]) => (b as number) - (a as number))
            .map(([k, v]) => `${SUB_EMOTION_LABELS[k] || k}(${((v as number) * 10).toFixed(0)})`)
            .join(', ');
          if (sub) lines.push(`サブ感情: ${sub}`);
        }
        if (entry.analysis.actions?.length) {
          lines.push(`行動: ${entry.analysis.actions.join(', ')}`);
        }
      }

      // AI Comment
      if (entry.aiComment) {
        lines.push('');
        lines.push(`💬 AIコメント: ${entry.aiComment}`);
      }
      if (entry.analysis?.coachingQuestion) {
        lines.push(`❓ 問いかけ: ${entry.analysis.coachingQuestion}`);
      }
      if (entry.analysis?.lifeReflectionQuestion) {
        lines.push(`🌟 人生の問い: ${entry.analysis.lifeReflectionQuestion}`);
      }

      // Focus insights
      if (entry.analysis?.focusInsights) {
        for (const [tagId, insight] of Object.entries(entry.analysis.focusInsights)) {
          if (insight) lines.push(`  [${focusTagLabels[tagId] || tagId}] ${insight}`);
        }
      }

      lines.push('');
      lines.push('');
    }

    lines.push('====================================');
    lines.push('— TARUSHIRU Journal Export End —');

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tarushiru_journal_${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`${sorted.length}件の日記をエクスポートしました`, 'success');
  };

  // Get current template placeholder
  const currentTemplate = JOURNAL_TEMPLATES.find(t => t.id === selectedTemplate) || JOURNAL_TEMPLATES[0];

  return (
    <div className="space-y-6 pb-24">
      <header className="mb-4 flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-navy-900">Journal</h2>
          <p className="text-sm text-gray-500">日々の思考と感情を整理する。</p>
        </div>
        <div className="bg-navy-50 p-1 rounded-lg flex space-x-1">
          <button
            onClick={() => setMode('list')}
            className={`p-2 rounded-md transition-all ${mode === 'list' ? 'bg-white shadow text-navy-900' : 'text-gray-400 hover:text-navy-700'}`}
          >
            <List size={20} />
          </button>
          <button
            onClick={() => setMode('analysis')}
            className={`p-2 rounded-md transition-all ${mode === 'analysis' ? 'bg-white shadow text-navy-900' : 'text-gray-400 hover:text-navy-700'}`}
          >
            <BarChart2 size={20} />
          </button>
        </div>
      </header>

      {mode === 'list' && !editingId && (
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-6">
          {/* A3: Template selector pills */}
          <div className="flex space-x-2 mb-3 overflow-x-auto scrollbar-hide pb-1">
            {JOURNAL_TEMPLATES.map(t => (
              <button
                key={t.id}
                onClick={() => {
                  setSelectedTemplate(t.id);
                }}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                  selectedTemplate === t.id
                    ? 'bg-navy-900 text-white shadow-sm'
                    : 'bg-navy-50 text-gray-500 hover:bg-navy-100 hover:text-navy-700'
                }`}
              >
                <t.icon size={12} />
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {/* Focus Tag Selector */}
          <div className="mb-3">
            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5 block">フォーカス（任意）</label>
            <div className="flex space-x-2 overflow-x-auto scrollbar-hide pb-1">
              {FOCUS_TAGS.map(tag => {
                const isSelected = selectedFocusTags.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    onClick={() => toggleFocusTag(tag.id)}
                    className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all border ${
                      isSelected
                        ? 'text-white border-transparent shadow-sm'
                        : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'
                    }`}
                    style={isSelected ? { backgroundColor: tag.color } : {}}
                  >
                    <tag.icon size={12} />
                    <span>{tag.label}</span>
                  </button>
                );
              })}
            </div>
            {suggestedTags.length > 0 && (
              <div className="mt-2 flex items-center gap-2 flex-wrap animate-in fade-in slide-in-from-top-1">
                <span className="text-[9px] text-indigo-500 font-bold flex items-center">
                  <Sparkles size={10} className="mr-0.5"/>AI提案:
                </span>
                {suggestedTags.map(tagId => {
                  const tag = FOCUS_TAGS.find(t => t.id === tagId);
                  if (!tag) return null;
                  return (
                    <button
                      key={tagId}
                      onClick={() => {
                        toggleFocusTag(tagId as FocusTag);
                        setSuggestedTags(prev => prev.filter(t => t !== tagId));
                      }}
                      className="flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-medium border border-dashed border-indigo-300 bg-indigo-50/50 text-indigo-700 hover:bg-indigo-100 transition-all"
                    >
                      <tag.icon size={10} />
                      <span>+ {tag.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Conditional structured inputs for selected focus tags */}
          {selectedFocusTags.length > 0 && (
            <div className="space-y-2 mb-3">
              {selectedFocusTags.includes('health') && (
                <div className="p-3 bg-green-50 rounded-xl border-l-4 border-green-400 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-green-800">睡眠時間</label>
                    <div className="flex items-center space-x-2">
                      <input type="number" min={0} max={12} step={0.5}
                        value={(focusInputs.health as any)?.sleepHours ?? ''}
                        onChange={e => updateFocusInput('health', 'sleepHours', e.target.value ? parseFloat(e.target.value) : undefined)}
                        className="w-16 p-1.5 bg-white rounded-lg text-xs text-center border border-green-200"
                        placeholder="--"
                      />
                      <span className="text-xs text-green-600">時間</span>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-green-800 mb-1 block">体調</label>
                    <div className="flex space-x-1">
                      {LEVEL_LABELS_5.health.map((label, i) => (
                        <button key={i} onClick={() => updateFocusInput('health', 'healthStatus', i + 1)}
                          className={`flex-1 py-1 rounded-lg text-[10px] font-medium transition-all ${
                            (focusInputs.health as any)?.healthStatus === i + 1
                              ? 'bg-green-500 text-white shadow-sm' : 'bg-white text-gray-500 border border-gray-200'
                          }`}>{label}</button>
                      ))}
                    </div>
                  </div>
                  <input placeholder="運動メモ（任意）" value={(focusInputs.health as any)?.exercise || ''}
                    onChange={e => updateFocusInput('health', 'exercise', e.target.value)}
                    className="w-full p-2 bg-white rounded-lg text-xs border border-green-200" />
                </div>
              )}

              {selectedFocusTags.includes('beauty') && (
                <div className="p-3 bg-pink-50 rounded-xl border-l-4 border-pink-400 space-y-2.5">
                  <div>
                    <label className="text-xs font-bold text-pink-800 mb-1 block">肌の調子</label>
                    <div className="flex space-x-1">
                      {LEVEL_LABELS_5.beauty.map((label, i) => (
                        <button key={i} onClick={() => updateFocusInput('beauty', 'skinCondition', i + 1)}
                          className={`flex-1 py-1 rounded-lg text-[10px] font-medium transition-all ${
                            (focusInputs.beauty as any)?.skinCondition === i + 1
                              ? 'bg-pink-500 text-white shadow-sm' : 'bg-white text-gray-500 border border-gray-200'
                          }`}>{label}</button>
                      ))}
                    </div>
                  </div>
                  <input placeholder="実施したケア（任意）" value={(focusInputs.beauty as any)?.beautyRoutine || ''}
                    onChange={e => updateFocusInput('beauty', 'beautyRoutine', e.target.value)}
                    className="w-full p-2 bg-white rounded-lg text-xs border border-pink-200" />
                  <input placeholder="気になる点（任意）" value={(focusInputs.beauty as any)?.concerns || ''}
                    onChange={e => updateFocusInput('beauty', 'concerns', e.target.value)}
                    className="w-full p-2 bg-white rounded-lg text-xs border border-pink-200" />
                </div>
              )}

              {selectedFocusTags.includes('career') && (
                <div className="p-3 bg-blue-50 rounded-xl border-l-4 border-blue-400 space-y-2.5">
                  <input placeholder="今日の成果・進捗（任意）" value={(focusInputs.career as any)?.achievements || ''}
                    onChange={e => updateFocusInput('career', 'achievements', e.target.value)}
                    className="w-full p-2 bg-white rounded-lg text-xs border border-blue-200" />
                  <input placeholder="課題・壁（任意）" value={(focusInputs.career as any)?.challenges || ''}
                    onChange={e => updateFocusInput('career', 'challenges', e.target.value)}
                    className="w-full p-2 bg-white rounded-lg text-xs border border-blue-200" />
                  <input placeholder="学び・気づき（任意）" value={(focusInputs.career as any)?.learnings || ''}
                    onChange={e => updateFocusInput('career', 'learnings', e.target.value)}
                    className="w-full p-2 bg-white rounded-lg text-xs border border-blue-200" />
                </div>
              )}

              {selectedFocusTags.includes('goals') && (
                <div className="p-3 bg-amber-50 rounded-xl border-l-4 border-amber-400 space-y-2.5">
                  <input placeholder="進捗の振り返り（任意）" value={(focusInputs.goals as any)?.progressReflection || ''}
                    onChange={e => updateFocusInput('goals', 'progressReflection', e.target.value)}
                    className="w-full p-2 bg-white rounded-lg text-xs border border-amber-200" />
                  <input placeholder="次のアクション（任意）" value={(focusInputs.goals as any)?.nextAction || ''}
                    onChange={e => updateFocusInput('goals', 'nextAction', e.target.value)}
                    className="w-full p-2 bg-white rounded-lg text-xs border border-amber-200" />
                </div>
              )}

              {selectedFocusTags.includes('values') && (
                <div className="p-3 bg-purple-50 rounded-xl border-l-4 border-purple-400 space-y-2.5">
                  <input placeholder="価値観に関する内省（任意）" value={(focusInputs.values as any)?.reflection || ''}
                    onChange={e => updateFocusInput('values', 'reflection', e.target.value)}
                    className="w-full p-2 bg-white rounded-lg text-xs border border-purple-200" />
                  <div>
                    <label className="text-xs font-bold text-purple-800 mb-1 block">今日の自分と価値観の一致度</label>
                    <div className="flex space-x-1">
                      {LEVEL_LABELS_5.values.map((label, i) => (
                        <button key={i} onClick={() => updateFocusInput('values', 'alignment', i + 1)}
                          className={`flex-1 py-1 rounded-lg text-[10px] font-medium transition-all ${
                            (focusInputs.values as any)?.alignment === i + 1
                              ? 'bg-purple-500 text-white shadow-sm' : 'bg-white text-gray-500 border border-gray-200'
                          }`}>{label}</button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {selectedFocusTags.includes('relationships') && (
                <div className="p-3 bg-pink-50 rounded-xl border-l-4 border-pink-300 space-y-2.5">
                  <input placeholder="人との関わり（任意）" value={(focusInputs.relationships as any)?.interactions || ''}
                    onChange={e => updateFocusInput('relationships', 'interactions', e.target.value)}
                    className="w-full p-2 bg-white rounded-lg text-xs border border-pink-200" />
                  <input placeholder="感謝したい人・こと（任意）" value={(focusInputs.relationships as any)?.gratitude || ''}
                    onChange={e => updateFocusInput('relationships', 'gratitude', e.target.value)}
                    className="w-full p-2 bg-white rounded-lg text-xs border border-pink-200" />
                </div>
              )}

              {selectedFocusTags.includes('finance') && (
                <div className="p-3 bg-emerald-50 rounded-xl border-l-4 border-emerald-400 space-y-2.5">
                  <input placeholder="支出メモ（任意）" value={(focusInputs.finance as any)?.spending || ''}
                    onChange={e => updateFocusInput('finance', 'spending', e.target.value)}
                    className="w-full p-2 bg-white rounded-lg text-xs border border-emerald-200" />
                  <div>
                    <label className="text-xs font-bold text-emerald-800 mb-1 block">お金に対する安心度</label>
                    <div className="flex space-x-1">
                      {LEVEL_LABELS_5.finance.map((label, i) => (
                        <button key={i} onClick={() => updateFocusInput('finance', 'financialMood', i + 1)}
                          className={`flex-1 py-1 rounded-lg text-[10px] font-medium transition-all ${
                            (focusInputs.finance as any)?.financialMood === i + 1
                              ? 'bg-emerald-500 text-white shadow-sm' : 'bg-white text-gray-500 border border-gray-200'
                          }`}>{label}</button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {selectedFocusTags.includes('learning') && (
                <div className="p-3 bg-indigo-50 rounded-xl border-l-4 border-indigo-400 space-y-2.5">
                  <input placeholder="学んだこと（任意）" value={(focusInputs.learning as any)?.topic || ''}
                    onChange={e => updateFocusInput('learning', 'topic', e.target.value)}
                    className="w-full p-2 bg-white rounded-lg text-xs border border-indigo-200" />
                  <input placeholder="情報源（任意）" value={(focusInputs.learning as any)?.source || ''}
                    onChange={e => updateFocusInput('learning', 'source', e.target.value)}
                    className="w-full p-2 bg-white rounded-lg text-xs border border-indigo-200" />
                  <input placeholder="気づき（任意）" value={(focusInputs.learning as any)?.insight || ''}
                    onChange={e => updateFocusInput('learning', 'insight', e.target.value)}
                    className="w-full p-2 bg-white rounded-lg text-xs border border-indigo-200" />
                </div>
              )}

              {selectedFocusTags.includes('mindfulness') && (
                <div className="p-3 bg-teal-50 rounded-xl border-l-4 border-teal-400 space-y-2.5">
                  <button
                    onClick={() => updateFocusInput('mindfulness', 'meditation', !(focusInputs.mindfulness as any)?.meditation)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${
                      (focusInputs.mindfulness as any)?.meditation
                        ? 'bg-teal-500 text-white border-transparent' : 'bg-white text-gray-500 border-gray-200'
                    }`}
                  >{(focusInputs.mindfulness as any)?.meditation ? '瞑想した' : '瞑想'}</button>
                  <input placeholder="感謝メモ（任意）" value={(focusInputs.mindfulness as any)?.gratitudeNote || ''}
                    onChange={e => updateFocusInput('mindfulness', 'gratitudeNote', e.target.value)}
                    className="w-full p-2 bg-white rounded-lg text-xs border border-teal-200" />
                  <div>
                    <label className="text-xs font-bold text-teal-800 mb-1 block">心の穏やかさ</label>
                    <div className="flex space-x-1">
                      {LEVEL_LABELS_5.mindfulness.map((label, i) => (
                        <button key={i} onClick={() => updateFocusInput('mindfulness', 'mood', i + 1)}
                          className={`flex-1 py-1 rounded-lg text-[10px] font-medium transition-all ${
                            (focusInputs.mindfulness as any)?.mood === i + 1
                              ? 'bg-teal-500 text-white shadow-sm' : 'bg-white text-gray-500 border border-gray-200'
                          }`}>{label}</button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Writing prompt: show only when template is 'free' and content is empty */}
          {selectedTemplate === 'free' && !content && (
            <>
              {latestLifeQuestion && (
                <div className="flex items-start space-x-2 mb-3 p-3 bg-gradient-to-r from-amber-50 to-yellow-50 rounded-lg border border-amber-200/60">
                  <Compass size={14} className="text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider block mb-1">人生の問い</span>
                    <span className="text-xs text-amber-900 leading-relaxed">{latestLifeQuestion}</span>
                  </div>
                </div>
              )}
              <div className="flex items-center space-x-2 mb-3 p-2 bg-yellow-50 rounded-lg border border-yellow-100">
                <Lightbulb size={14} className="text-yellow-500 shrink-0" />
                <span className="text-xs text-yellow-700">{writingPrompt}</span>
              </div>
            </>
          )}
          <div className="relative">
            <textarea
              ref={textareaRef}
              value={content}
              onChange={handleContentChange}
              placeholder={currentTemplate.placeholder}
              className="w-full min-h-[128px] p-3 pr-12 bg-navy-50 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-navy-500 text-gray-700 placeholder-gray-400 text-sm"
            />
            {voiceSupported && (
              <button
                onClick={toggleVoiceInput}
                type="button"
                aria-label={isRecording ? '音声入力を停止' : '音声入力を開始'}
                className={`absolute top-2 right-2 p-2 rounded-full transition-all ${
                  isRecording
                    ? 'bg-red-500 text-white shadow-lg animate-pulse'
                    : 'bg-white text-navy-600 shadow-sm hover:bg-navy-100 border border-gray-200'
                }`}
              >
                {isRecording ? <MicOff size={16} /> : <Mic size={16} />}
              </button>
            )}
          </div>
          <div className="mt-3 flex justify-between items-center">
            <span className="text-[10px] text-gray-300">
              {content.length}文字
              {isRecording && <span className="ml-2 text-red-500 font-medium">● 録音中</span>}
            </span>
            <button
              onClick={handleSubmit}
              disabled={isAnalyzing || !content}
              className="flex items-center space-x-2 bg-navy-900 text-white px-5 py-2.5 rounded-full hover:bg-navy-800 disabled:opacity-50 transition-all shadow-md active:scale-95"
            >
              {isAnalyzing ? <Loader2 className="animate-spin" size={18} /> : <Sparkles size={18} />}
              <span className="font-medium text-xs">保存 & AI分析</span>
            </button>
          </div>
        </div>
      )}

      {editingId && (
        <div className="bg-white rounded-2xl p-4 shadow-lg border-2 border-navy-100 mb-6 animate-in zoom-in-95">
          <h3 className="text-sm font-bold text-navy-900 mb-2">日記を編集</h3>
          <input
            type="datetime-local"
            value={editDate}
            onChange={e => setEditDate(e.target.value)}
            className="w-full mb-2 p-2 bg-gray-50 rounded border border-gray-200 text-sm"
          />
          <textarea
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            className="w-full h-32 p-3 bg-navy-50 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-navy-500 text-gray-700 text-sm mb-3"
          />
          <div className="flex justify-end space-x-2">
            <button onClick={cancelEdit} className="px-4 py-2 text-gray-500 hover:bg-gray-100 rounded-lg text-xs">キャンセル</button>
            <button onClick={saveEdit} className="px-4 py-2 bg-navy-900 text-white rounded-lg text-xs font-bold">更新する</button>
          </div>
        </div>
      )}

      {mode === 'list' ? (
        <div className="space-y-4">
          {/* A1: Search & Filter Bar */}
          <div className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100">
            <div className="flex items-center space-x-2">
              <div className="flex-1 relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="日記を検索..."
                  className="w-full pl-9 pr-3 py-2 bg-navy-50 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-500 text-gray-700 placeholder-gray-400"
                />
              </div>
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`p-2 rounded-lg transition-all ${showFilters || hasActiveFilters ? 'bg-navy-900 text-white' : 'bg-navy-50 text-gray-400 hover:text-navy-700'}`}
              >
                <Filter size={16} />
              </button>
              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  className="p-2 rounded-lg bg-red-50 text-red-500 hover:bg-red-100 transition-all"
                  title="フィルターをクリア"
                >
                  <XIcon size={16} />
                </button>
              )}
            </div>

            {showFilters && (
              <div className="mt-3 pt-3 border-t border-gray-100 space-y-3">
                {/* Theme filter */}
                {availableThemes.length > 0 && (
                  <div>
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5 block">テーマ</label>
                    <select
                      value={filterTheme || ''}
                      onChange={e => setFilterTheme(e.target.value || null)}
                      className="w-full px-3 py-1.5 bg-navy-50 rounded-lg text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-navy-500"
                    >
                      <option value="">すべてのテーマ</option>
                      {availableThemes.map(theme => (
                        <option key={theme} value={theme}>{theme}</option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Emotion filter */}
                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5 block">感情フィルター（支配的な感情）</label>
                  <div className="flex flex-wrap gap-1.5">
                    {(['joy', 'calm', 'anxiety', 'sadness', 'anger', 'excitement', 'trust', 'surprise'] as const).map(emotion => (
                      <button
                        key={emotion}
                        onClick={() => setFilterEmotion(filterEmotion === emotion ? null : emotion)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-medium transition-all border ${
                          filterEmotion === emotion
                            ? 'text-white border-transparent shadow-sm'
                            : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'
                        }`}
                        style={filterEmotion === emotion ? { backgroundColor: EMOTION_COLORS[emotion] } : {}}
                      >
                        {EMOTION_LABELS[emotion]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {hasActiveFilters && (
              <div className="mt-2 text-[10px] text-gray-400">
                {filteredEntries.length}件 / {entries.length}件の日記を表示中
              </div>
            )}
          </div>

          {filteredEntries.slice().reverse().map((entry) => (
            <div key={entry.id} className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 group">
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center space-x-2 text-xs font-medium text-gray-400">
                  <Calendar size={14} />
                  <span>{new Date(entry.date).toLocaleDateString()} {new Date(entry.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                </div>
                <div className="flex space-x-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => startEdit(entry)}
                    className="text-gray-300 hover:text-navy-600 transition-colors p-1"
                    title="編集"
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    onClick={() => handleDelete(entry.id)}
                    className="text-gray-300 hover:text-red-500 transition-colors p-1"
                    title="削除"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {/* Focus tag badges */}
              {entry.focusTags?.selectedTags && entry.focusTags.selectedTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {entry.focusTags.selectedTags.map(tagId => {
                    const tagDef = FOCUS_TAGS.find(t => t.id === tagId);
                    if (!tagDef) return null;
                    return (
                      <span key={tagId}
                        className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-medium text-white"
                        style={{ backgroundColor: tagDef.color }}
                      >
                        <tagDef.icon size={10} />
                        <span>{tagDef.label}</span>
                      </span>
                    );
                  })}
                </div>
              )}

              <p className="text-gray-800 whitespace-pre-wrap leading-relaxed mb-4 text-sm">{entry.content}</p>

              {(entry.analysis || entry.aiComment) && (
                <div className="bg-navy-50 rounded-xl p-4 space-y-4 border border-navy-100 relative overflow-hidden">
                  <div className="absolute -right-2 -bottom-2 opacity-5 text-navy-900 pointer-events-none">
                    <Sparkles size={64} />
                  </div>

                  {entry.aiComment && (
                    <div className="relative z-10">
                      <div className="flex items-start space-x-3 mb-2">
                        <Quote className="text-navy-300 shrink-0 mt-0.5" size={16} />
                        <p className="text-sm text-navy-800 font-medium italic leading-relaxed flex-1">
                          {entry.aiComment}
                        </p>
                        <button
                          onClick={() => toggleBookmark(entry)}
                          className="shrink-0 p-1 hover:bg-navy-100 rounded transition-colors"
                          title={entry.bookmarked ? 'ブックマーク解除' : 'ブックマーク'}
                        >
                          {entry.bookmarked ? (
                            <BookmarkCheck size={14} className="text-yellow-500" />
                          ) : (
                            <Bookmark size={14} className="text-navy-300" />
                          )}
                        </button>
                      </div>

                      {/* Coaching question */}
                      {entry.analysis?.coachingQuestion && (
                        <div className="mt-3 p-3 bg-white/60 rounded-lg border border-navy-100/50">
                          <div className="flex items-center space-x-2 mb-1">
                            <MessageCircle size={12} className="text-navy-500" />
                            <span className="text-[10px] font-bold text-navy-500 uppercase tracking-wider">問いかけ</span>
                          </div>
                          <p className="text-xs text-navy-700 leading-relaxed">{entry.analysis.coachingQuestion}</p>
                        </div>
                      )}

                      {/* Life Reflection Question */}
                      {entry.analysis?.lifeReflectionQuestion && (
                        <div className="mt-3 p-3 bg-gradient-to-r from-amber-50/80 to-yellow-50/80 rounded-lg border border-amber-200/50">
                          <div className="flex items-center space-x-2 mb-1">
                            <Compass size={12} className="text-amber-600" />
                            <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider">人生の問い</span>
                          </div>
                          <p className="text-xs text-amber-900 leading-relaxed">{entry.analysis.lifeReflectionQuestion}</p>
                        </div>
                      )}

                      {/* Focus Insights */}
                      {entry.analysis?.focusInsights && Object.keys(entry.analysis.focusInsights).length > 0 && (
                        <div className="mt-3 space-y-2">
                          {Object.entries(entry.analysis.focusInsights).map(([tagId, insight]) => {
                            const tagDef = FOCUS_TAGS.find(t => t.id === tagId);
                            if (!tagDef || !insight) return null;
                            return (
                              <div key={tagId} className="p-2.5 bg-white/60 rounded-lg border border-navy-100/50">
                                <div className="flex items-center space-x-1.5 mb-1">
                                  <tagDef.icon size={12} style={{ color: tagDef.color }} />
                                  <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: tagDef.color }}>
                                    {tagDef.label}
                                  </span>
                                </div>
                                <p className="text-xs text-navy-700 leading-relaxed">{insight}</p>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {entry.analysis && (
                    <div className="relative z-10">
                      {/* Expanded Emotion bar: show all 8 emotions > 0.1 */}
                      <div>
                        <div className="flex h-1.5 rounded-full overflow-hidden bg-white/50">
                          {Object.entries(entry.analysis.emotions)
                            .filter(([, v]) => (v as number) > 0.1)
                            .sort(([, a], [, b]) => (b as number) - (a as number))
                            .map(([key, val]) => (
                              <div key={key} style={{ width: `${(val as number) * 100}%`, backgroundColor: EMOTION_COLORS[key] || '#d1d5db' }} />
                            ))
                          }
                        </div>
                        {/* Dynamic top 3-4 emotion labels */}
                        <div className="flex justify-between text-[10px] text-gray-400 mt-1 px-1">
                          {Object.entries(entry.analysis.emotions)
                            .filter(([, v]) => (v as number) > 0.15)
                            .sort(([, a], [, b]) => (b as number) - (a as number))
                            .slice(0, 4)
                            .map(([key]) => (
                              <span key={key} style={{ color: EMOTION_COLORS[key] || '#9ca3af' }}>{EMOTION_LABELS[key] || key}</span>
                            ))
                          }
                        </div>
                      </div>

                      {/* Sub-emotions */}
                      {entry.analysis.subEmotions && Object.keys(entry.analysis.subEmotions).length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {Object.entries(entry.analysis.subEmotions)
                            .filter(([, v]) => v && v > 0.3)
                            .sort(([, a], [, b]) => (b || 0) - (a || 0))
                            .map(([key, val]) => (
                              <span key={key} className="inline-flex items-center bg-white/70 text-navy-600 px-2 py-0.5 rounded-full text-[10px] border border-navy-100/50">
                                {SUB_EMOTION_LABELS[key] || key} {((val || 0) * 10).toFixed(0)}
                              </span>
                            ))
                          }
                        </div>
                      )}

                      {/* Themes */}
                      <div className="flex flex-wrap gap-2 pt-2">
                        {entry.analysis.themes?.map((theme, idx) => (
                          <span key={idx} className="inline-flex items-center space-x-1 bg-white text-navy-700 px-2 py-1 rounded-md text-[10px] border border-navy-100 shadow-sm">
                            <Tag size={10} />
                            <span>{theme}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
            <h3 className="text-sm font-bold text-navy-900 mb-4">感情の推移 (直近)</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={emotionData}>
                  <XAxis dataKey="date" tick={{fontSize: 10}} tickLine={false} axisLine={false} />
                  <YAxis hide domain={[0, 1]} />
                  <Tooltip contentStyle={{backgroundColor: '#fff', fontSize: '12px'}} />
                  <Legend wrapperStyle={{fontSize: '12px'}}/>
                  <Line type="monotone" dataKey="joy" stroke="#facc15" strokeWidth={2} name="喜び" dot={false} />
                  <Line type="monotone" dataKey="anxiety" stroke="#c084fc" strokeWidth={2} name="不安" dot={false} />
                  <Line type="monotone" dataKey="calm" stroke="#93c5fd" strokeWidth={2} name="平穏" dot={false} />
                  <Line type="monotone" dataKey="excitement" stroke="#fb923c" strokeWidth={2} name="ワクワク" dot={false} />
                  <Line type="monotone" dataKey="trust" stroke="#34d399" strokeWidth={2} name="安心" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Focus Tag Trend Charts */}
          {focusTagTrendData && (
            <>
              {/* Sleep & Health Chart */}
              {(focusTagTrendData.hasSleep || focusTagTrendData.hasHealth) && (
                <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                  <div className="flex items-center space-x-2 mb-4">
                    <Activity size={16} className="text-green-500" />
                    <h3 className="text-sm font-bold text-navy-900">健康トラッキング</h3>
                  </div>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={focusTagTrendData.data}>
                        <XAxis dataKey="date" tick={{fontSize: 10}} tickLine={false} axisLine={false} />
                        <YAxis
                          yAxisId="sleep"
                          orientation="left"
                          domain={[0, 12]}
                          tick={{fontSize: 10}}
                          tickLine={false}
                          axisLine={false}
                          label={{ value: '時間', angle: -90, position: 'insideLeft', style: { fontSize: 10, fill: '#22c55e' } }}
                          hide={!focusTagTrendData.hasSleep}
                        />
                        <YAxis
                          yAxisId="level"
                          orientation="right"
                          domain={[1, 5]}
                          ticks={[1, 2, 3, 4, 5]}
                          tick={{fontSize: 10}}
                          tickLine={false}
                          axisLine={false}
                          label={{ value: 'レベル', angle: 90, position: 'insideRight', style: { fontSize: 10, fill: '#3b82f6' } }}
                          hide={!focusTagTrendData.hasHealth}
                        />
                        <Tooltip
                          contentStyle={{backgroundColor: '#fff', fontSize: '12px', borderRadius: '8px'}}
                          // eslint-disable-next-line @typescript-eslint/no-explicit-any
                          formatter={(value: any, name: any) => {
                            if (name === '睡眠時間') return [`${value}時間`, name];
                            if (name === '体調') return [`${value}/5`, name];
                            return [value, name];
                          }}
                        />
                        <Legend wrapperStyle={{fontSize: '11px'}}/>
                        {focusTagTrendData.hasSleep && (
                          <Line yAxisId="sleep" type="monotone" dataKey="sleepHours" stroke="#22c55e" strokeWidth={2.5} name="睡眠時間" dot={{ r: 3, fill: '#22c55e' }} connectNulls />
                        )}
                        {focusTagTrendData.hasHealth && (
                          <Line yAxisId="level" type="monotone" dataKey="healthStatus" stroke="#3b82f6" strokeWidth={2} name="体調" dot={{ r: 3, fill: '#3b82f6' }} connectNulls strokeDasharray="5 3" />
                        )}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  {focusTagTrendData.hasSleep && (() => {
                    const sleepValues = focusTagTrendData.data.filter(d => d.sleepHours !== null).map(d => d.sleepHours!);
                    if (sleepValues.length < 2) return null;
                    const avg = sleepValues.reduce((s, v) => s + v, 0) / sleepValues.length;
                    const recent = sleepValues[sleepValues.length - 1];
                    const trend = recent > avg ? '上昇傾向 ↑' : recent < avg ? '下降傾向 ↓' : '安定';
                    return (
                      <div className="mt-3 flex items-center space-x-4 text-xs text-gray-500">
                        <span>平均: <strong className="text-navy-700">{avg.toFixed(1)}時間</strong></span>
                        <span>直近: <strong className="text-navy-700">{recent}時間</strong></span>
                        <span className={`font-medium ${recent > avg ? 'text-green-600' : recent < avg ? 'text-amber-600' : 'text-gray-500'}`}>{trend}</span>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Beauty Chart */}
              {focusTagTrendData.hasSkin && (
                <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                  <div className="flex items-center space-x-2 mb-4">
                    <Sparkles size={16} className="text-pink-400" />
                    <h3 className="text-sm font-bold text-navy-900">美容トラッキング</h3>
                  </div>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={focusTagTrendData.data}>
                        <XAxis dataKey="date" tick={{fontSize: 10}} tickLine={false} axisLine={false} />
                        <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tick={{fontSize: 10}} tickLine={false} axisLine={false} />
                        <Tooltip
                          contentStyle={{backgroundColor: '#fff', fontSize: '12px', borderRadius: '8px'}}
                          // eslint-disable-next-line @typescript-eslint/no-explicit-any
                          formatter={(value: any) => [`${value}/5`, '肌の調子']}
                        />
                        <Legend wrapperStyle={{fontSize: '11px'}}/>
                        <Line type="monotone" dataKey="skinCondition" stroke="#f472b6" strokeWidth={2.5} name="肌の調子" dot={{ r: 3, fill: '#f472b6' }} connectNulls />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {/* Wellbeing Composite Chart (values, finance, mindfulness) */}
              {(focusTagTrendData.hasValues || focusTagTrendData.hasFinance || focusTagTrendData.hasMindfulness) && (
                <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                  <div className="flex items-center space-x-2 mb-4">
                    <Heart size={16} className="text-teal-500" />
                    <h3 className="text-sm font-bold text-navy-900">ウェルビーイング</h3>
                  </div>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={focusTagTrendData.data}>
                        <XAxis dataKey="date" tick={{fontSize: 10}} tickLine={false} axisLine={false} />
                        <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tick={{fontSize: 10}} tickLine={false} axisLine={false} />
                        <Tooltip
                          contentStyle={{backgroundColor: '#fff', fontSize: '12px', borderRadius: '8px'}}
                          // eslint-disable-next-line @typescript-eslint/no-explicit-any
                          formatter={(value: any, name: any) => [`${value}/5`, name]}
                        />
                        <Legend wrapperStyle={{fontSize: '11px'}}/>
                        {focusTagTrendData.hasValues && (
                          <Line type="monotone" dataKey="valuesAlignment" stroke="#8b5cf6" strokeWidth={2} name="価値観一致度" dot={{ r: 3, fill: '#8b5cf6' }} connectNulls />
                        )}
                        {focusTagTrendData.hasFinance && (
                          <Line type="monotone" dataKey="financialMood" stroke="#10b981" strokeWidth={2} name="お金の安心度" dot={{ r: 3, fill: '#10b981' }} connectNulls />
                        )}
                        {focusTagTrendData.hasMindfulness && (
                          <Line type="monotone" dataKey="mindfulnessMood" stroke="#14b8a6" strokeWidth={2} name="心の穏やかさ" dot={{ r: 3, fill: '#14b8a6' }} connectNulls />
                        )}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Weekly Summary (this week) */}
          <div className="bg-gradient-to-br from-indigo-50 to-purple-50 p-5 rounded-2xl shadow-sm border border-indigo-100 space-y-3">
            <h3 className="text-sm font-bold text-navy-900 flex items-center">
              <Calendar size={16} className="mr-2 text-indigo-600"/>
              今週の振り返り（直近7日）
            </h3>
            <p className="text-[11px] text-gray-500">
              AIが今週の内省を言語化し、来週への問いを残します。日曜の夜におすすめ。
            </p>
            <button
              onClick={handleGenerateWeekly}
              disabled={isGeneratingWeekly}
              className="w-full bg-indigo-600 text-white py-3 rounded-xl font-bold hover:bg-indigo-700 transition-all flex items-center justify-center space-x-2 shadow-md disabled:opacity-50"
            >
              {isGeneratingWeekly ? <Loader2 className="animate-spin" size={18}/> : <Sparkles size={18} className="text-yellow-300"/>}
              <span>今週のサマリーを生成</span>
            </button>
            {weeklyReport && (
              <div className="mt-2 p-4 bg-white rounded-xl border border-indigo-100 animate-in zoom-in-95">
                <div className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed prose prose-sm max-w-none">
                  {weeklyReport}
                </div>
              </div>
            )}
          </div>

          {/* Emotion Heatmap */}
          <EmotionHeatmap entries={entries} />

          {/* Pattern Detection */}
          <div className="bg-gradient-to-br from-emerald-50 to-teal-50 p-5 rounded-2xl shadow-sm border border-emerald-100 space-y-3">
            <h3 className="text-sm font-bold text-navy-900 flex items-center">
              <Activity size={16} className="mr-2 text-emerald-600"/>
              パターン検出 & 早期アラート
            </h3>
            <p className="text-[11px] text-gray-500">
              直近14日 vs 過去ベースラインから、あなた固有のパターンをAIが発見します
            </p>
            <button
              onClick={handleDetectPatterns}
              disabled={isDetectingPatterns}
              className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold hover:bg-emerald-700 transition-all flex items-center justify-center space-x-2 shadow-md disabled:opacity-50"
            >
              {isDetectingPatterns ? <Loader2 className="animate-spin" size={18}/> : <Sparkles size={18} className="text-yellow-300"/>}
              <span>パターンを検出</span>
            </button>
            {patternAlerts.length > 0 && (
              <div className="space-y-2">
                <p className="text-[10px] font-bold text-navy-900 uppercase">⚠ アラート</p>
                {patternAlerts.map((a, i) => (
                  <div key={i} className={`p-3 rounded-lg border ${a.severity === 'warn' ? 'bg-orange-50 border-orange-200' : 'bg-blue-50 border-blue-200'}`}>
                    <p className="text-xs font-bold text-navy-900">{a.title}</p>
                    <p className="text-[11px] text-gray-700 mt-0.5">{a.detail}</p>
                  </div>
                ))}
              </div>
            )}
            {patternInsights.length > 0 && (
              <div className="space-y-2">
                <p className="text-[10px] font-bold text-navy-900 uppercase">💡 隠れた気づき</p>
                {patternInsights.map((ins, i) => (
                  <div key={i} className="p-3 rounded-lg bg-white border border-emerald-100">
                    <p className="text-xs font-bold text-navy-900">{ins.title}</p>
                    <p className="text-[11px] text-gray-700 mt-0.5">{ins.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold text-navy-900 flex items-center">
                <Clock size={16} className="mr-2 text-navy-600"/>
                分析期間
              </h3>
            </div>

            <div className="flex p-1 bg-navy-50 rounded-xl space-x-1">
              {(['1m', '3m', '6m', '1y', '2y'] as Timeframe[]).map((tf) => (
                <button
                  key={tf}
                  onClick={() => setReportTimeframe(tf)}
                  className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition-all ${
                    reportTimeframe === tf ? 'bg-white text-navy-900 shadow-sm' : 'text-gray-400 hover:text-navy-600'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>

            <button
              onClick={handleGenerateTrend}
              disabled={isGeneratingTrend}
              className="w-full bg-navy-900 text-white py-3 rounded-xl font-bold hover:bg-navy-800 transition-all flex items-center justify-center space-x-2"
            >
              {isGeneratingTrend ? <Loader2 className="animate-spin" size={18}/> : <Sparkles size={18} className="text-yellow-400" />}
              <span>AI成長レポートを生成</span>
            </button>

            {trendReport && (
              <div className="mt-4 p-4 bg-navy-50 rounded-xl border border-navy-100 animate-in zoom-in-95">
                <div className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed prose prose-sm max-w-none">
                  {trendReport}
                </div>
              </div>
            )}
          </div>

          {/* Export All Data */}
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
            <div className="flex items-center space-x-2 mb-3">
              <Download size={16} className="text-navy-600" />
              <h3 className="text-sm font-bold text-navy-900">日記データのエクスポート</h3>
            </div>
            <p className="text-xs text-gray-500 mb-3">
              全{entries.length}件の日記・感情分析・AIコメント・プロフィール・目標をテキストファイルとして書き出します。
              AIで人生ストーリーの作成や深い分析に活用できます。
            </p>
            <button
              onClick={handleExportAllData}
              disabled={entries.length === 0}
              className="w-full bg-navy-900 text-white py-3 rounded-xl font-bold hover:bg-navy-800 transition-all flex items-center justify-center space-x-2 disabled:opacity-40"
            >
              <Download size={18} />
              <span>全データをテキストで書き出す</span>
            </button>
          </div>

          {/* Re-analysis of past entries */}
          {entriesNeedingReanalysis.length > 0 && (
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-3">
              <div className="flex items-center space-x-2">
                <RefreshCw size={16} className="text-navy-600" />
                <h3 className="text-sm font-bold text-navy-900">過去の日記を再分析</h3>
              </div>
              <p className="text-xs text-gray-500">
                {entriesNeedingReanalysis.length}件の日記に新しい感情分析（35種のサブ感情）が未適用です。
                再分析すると、より精密な感情データが得られます。
              </p>
              {isReanalyzing ? (
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <Loader2 className="animate-spin text-navy-600" size={16} />
                    <span className="text-xs text-navy-700 font-medium">
                      {reanalysisProgress.done} / {reanalysisProgress.total} 件を分析中...
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div
                      className="bg-navy-600 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${reanalysisProgress.total > 0 ? (reanalysisProgress.done / reanalysisProgress.total) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              ) : (
                <button
                  onClick={handleReanalyze}
                  className="w-full bg-navy-900 text-white py-3 rounded-xl font-bold hover:bg-navy-800 transition-all flex items-center justify-center space-x-2"
                >
                  <RefreshCw size={18} />
                  <span>{entriesNeedingReanalysis.length}件を再分析する</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
