'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ViewState, AppData, JournalEntry, UserProfile, AIMemory,
  MyProfileData, Insight, ImportBatch, ChronicleEvent, MemorySettings,
  Experiment, InterestMapData, LifeDesignItem, Decision, PersonProfile,
} from '@/types';
// SelfReflection / HealthImport / AI persona 削除済み
import { hashPassword, verifyPassword } from '@/lib/crypto';
import { loadAppData, saveAppData, INITIAL_APP_DATA } from '@/lib/storage';
import { Navigation } from '@/components/Navigation';
import { Journal } from '@/components/Journal';
import { Money } from '@/components/Money';
import { Profile } from '@/components/Profile';
import { Goals } from '@/components/Goals';
import { Auth } from '@/components/Auth';
import { PublicProfile } from '@/components/PublicProfile';
import { Dashboard } from '@/components/Dashboard';
import { BackupReminder } from '@/components/BackupReminder';
import { Onboarding } from '@/components/Onboarding';
import { ToastProvider, useToast } from '@/components/Toast';
import { SelfHub } from '@/components/SelfHub';
import { MyProfile } from '@/components/MyProfile';
import { Insights } from '@/components/Insights';
import { ImportLife } from '@/components/ImportLife';
import { Memories } from '@/components/Memories';
import { Chronicle } from '@/components/Chronicle';
import { Evolution } from '@/components/Evolution';
import { YearlyReview } from '@/components/YearlyReview';
import { Experiments } from '@/components/Experiments';
import { InterestMap } from '@/components/InterestMap';
import { LifeDesign } from '@/components/LifeDesign';
import { Decisions } from '@/components/Decisions';
import { People } from '@/components/People';

const ONBOARDING_KEY = 'tarushiru_onboarding_done';

function AppShellInner() {
  const { showToast } = useToast();
  const [view, setView] = useState<ViewState>(ViewState.AUTH);
  const [data, setData] = useState<AppData>(INITIAL_APP_DATA);
  const [isInitialized, setIsInitialized] = useState(false);
  const [authError, setAuthError] = useState<string | undefined>(undefined);
  const [sharedProfile, setSharedProfile] = useState<UserProfile | null>(null);
  const [isPreviewingSelf, setIsPreviewingSelf] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  // Public profile from URL hash
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      if (hash.startsWith('#profile=')) {
        try {
          const encodedData = hash.replace('#profile=', '');
          const decodedJson = decodeURIComponent(escape(atob(encodedData)));
          const profile = JSON.parse(decodedJson);
          setSharedProfile(profile);
          setView(ViewState.PUBLIC_PROFILE);
          setIsPreviewingSelf(false);
        } catch (e) {
          console.error('Invalid shared profile link', e);
        }
      }
    };

    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // 初回ロード
  useEffect(() => {
    setData(loadAppData());
    setIsInitialized(true);
  }, []);

  // 自動保存
  useEffect(() => {
    if (isInitialized) {
      const result = saveAppData(data);
      if (!result.ok && result.error) {
        console.warn('save failed:', result.error);
      }
    }
  }, [data, isInitialized]);

  // AI memory update
  const updateAIMemory = useCallback((entry: JournalEntry) => {
    if (!entry.analysis) return;
    setData((prev) => {
      const currentMemory: AIMemory = prev.aiMemory || { patterns: [], lastQuestion: '', updatedAt: '' };
      const lastQuestion = entry.analysis?.coachingQuestion || currentMemory.lastQuestion;
      const newPatterns = [...currentMemory.patterns];
      const themes = entry.analysis?.themes || [];
      const existingThemes = prev.journal.slice(-10).flatMap((e) => e.analysis?.themes || []);
      themes.forEach((theme) => {
        const count = existingThemes.filter((t) => t === theme).length;
        if (count >= 3) {
          const pattern = `「${theme}」が繰り返し登場（直近10件で${count}回）`;
          if (!newPatterns.includes(pattern)) {
            newPatterns.push(pattern);
          }
        }
      });
      while (newPatterns.length > 10) newPatterns.shift();
      return {
        ...prev,
        aiMemory: { patterns: newPatterns, lastQuestion, updatedAt: new Date().toISOString() },
      };
    });
  }, []);

  const handleLogin = async (email: string, password: string) => {
    setAuthError(undefined);
    if (!data.user) {
      const hashedPassword = await hashPassword(password);
      setData((prev) => ({
        ...prev,
        user: { name: email.split('@')[0], email, password: hashedPassword, mbti: '', strengths: [], skills: [], history: '' },
      }));
      const onboardingDone = localStorage.getItem(ONBOARDING_KEY);
      if (!onboardingDone) setShowOnboarding(true);
      setView(ViewState.DASHBOARD);
    } else {
      const storedPassword = data.user.password || '';
      const isValid = await verifyPassword(password, storedPassword);
      if (isValid) {
        if (!storedPassword.includes(':') || storedPassword.length < 40) {
          const hashedPassword = await hashPassword(password);
          setData((prev) => ({ ...prev, user: prev.user ? { ...prev.user, password: hashedPassword } : prev.user }));
        }
        setView(ViewState.DASHBOARD);
      } else {
        setAuthError('パスワードが違います');
      }
    }
  };

  const handleOnboardingComplete = () => {
    localStorage.setItem(ONBOARDING_KEY, 'true');
    setShowOnboarding(false);
  };

  const handlePreviewSelf = () => {
    if (data.user) {
      setSharedProfile(data.user);
      setIsPreviewingSelf(true);
      setView(ViewState.PUBLIC_PROFILE);
    }
  };

  const handleImportData = (newData: AppData) => {
    setData(newData);
    showToast('データをインポートしました。', 'success');
  };

  const handleExitPublic = () => {
    setView(ViewState.PROFILE);
    setSharedProfile(null);
    setIsPreviewingSelf(false);
    if (window.location.hash.startsWith('#profile=')) {
      window.history.pushState('', document.title, window.location.pathname + window.location.search);
    }
  };

  const handleAddJournalEntry = (entry: JournalEntry) => {
    setData((p) => ({ ...p, journal: [...p.journal, entry] }));
    updateAIMemory(entry);
  };

  const handleUpdateJournalEntry = (updatedEntry: JournalEntry) => {
    setData((prev) => ({
      ...prev,
      journal: prev.journal.map((entry) => (entry.id === updatedEntry.id ? updatedEntry : entry)),
    }));
  };

  const handleDeleteJournalEntry = (id: string) => {
    setData((prev) => ({ ...prev, journal: prev.journal.filter((entry) => entry.id !== id) }));
  };

  const handleDashboardNavigate = (target: 'JOURNAL' | 'GOALS' | 'MONEY') => {
    setView(ViewState[target]);
  };

  // ===== v5 handlers =====
  const handleUpdateMyProfile = (mp: MyProfileData) => setData((p) => ({ ...p, myProfile: mp }));
  const handleUpdateInsights = (ins: Insight[]) => setData((p) => ({ ...p, insights: ins }));

  const handleImportBatch = (newEntries: JournalEntry[], batch: ImportBatch) => {
    setData((p) => ({
      ...p,
      journal: [...p.journal, ...newEntries].sort((a, b) => a.date.localeCompare(b.date)),
      importBatches: [...(p.importBatches || []), batch],
    }));
    showToast(`${newEntries.length}件を取り込みました`, 'success');
  };

  const handleUndoBatch = (batchId: string) => {
    setData((p) => {
      const batch = (p.importBatches || []).find((b) => b.id === batchId);
      if (!batch) return p;
      const ids = new Set(batch.entryIds);
      return {
        ...p,
        journal: p.journal.filter((e) => !ids.has(e.id)),
        importBatches: (p.importBatches || []).filter((b) => b.id !== batchId),
      };
    });
    showToast('バッチを取り消しました', 'success');
  };

  const handleSplitEntry = (entryId: string, splits: JournalEntry[]) => {
    setData((p) => {
      const idx = p.journal.findIndex((e) => e.id === entryId);
      if (idx < 0) return p;
      const newJournal = [...p.journal];
      newJournal.splice(idx, 1, ...splits);
      newJournal.sort((a, b) => a.date.localeCompare(b.date));
      // インポートバッチの参照も更新
      const newBatches = (p.importBatches || []).map((b) => {
        if (!b.entryIds.includes(entryId)) return b;
        const newIds = b.entryIds.filter((i) => i !== entryId).concat(splits.map((s) => s.id));
        return { ...b, entryIds: newIds, rawStats: { ...b.rawStats, totalEntries: b.rawStats.totalEntries - 1 + splits.length } };
      });
      return { ...p, journal: newJournal, importBatches: newBatches };
    });
    showToast(`${splits.length}件に分割しました`, 'success');
  };

  const handleUpdateChronicle = (events: ChronicleEvent[]) => setData((p) => ({ ...p, chronicle: events }));
  const handleUpdateMemorySettings = (s: MemorySettings) => setData((p) => ({ ...p, memorySettings: s }));
  const handleUpdateExperiments = (e: Experiment[]) => setData((p) => ({ ...p, experiments: e }));
  const handleUpdateInterestMap = (m: InterestMapData) => setData((p) => ({ ...p, interestMap: m }));
  const handleUpdateLifeDesign = (l: LifeDesignItem[]) => setData((p) => ({ ...p, lifeDesign: l }));
  const handleUpdateDecisions = (d: Decision[]) => setData((p) => ({ ...p, decisions: d }));
  const handleUpdatePeople = (ppl: PersonProfile[]) => setData((p) => ({ ...p, people: ppl }));

  if (!isInitialized) return null;
  if (showOnboarding) return <Onboarding onComplete={handleOnboardingComplete} />;

  if (view === ViewState.PUBLIC_PROFILE && sharedProfile) {
    return (
      <PublicProfile
        profile={sharedProfile}
        isPreview={isPreviewingSelf}
        onBack={handleExitPublic}
        onStartDiagnosis={() => setView(ViewState.PROFILE)}
      />
    );
  }

  if (view === ViewState.AUTH) {
    return <Auth onLogin={handleLogin} hasExistingAccount={!!data.user} error={authError} />;
  }

  const recentJournal = data.journal.slice(-5);

  // v5 counts
  const myProfile = data.myProfile || { items: [] };
  const counts = {
    profile: myProfile.items.length,
    profileApproved: myProfile.items.filter((i) => i.status === 'user_approved' || i.status === 'user_modified').length,
    insights: (data.insights || []).length,
    chronicle: (data.chronicle || []).length,
    experiments: (data.experiments || []).length,
    running: (data.experiments || []).filter((e) => e.status === 'running').length,
    lifeDesign: (data.lifeDesign || []).length,
    decisions: (data.decisions || []).length,
    people: (data.people || []).length,
    interests: (data.interestMap?.nodes || []).length,
    imports: (data.importBatches || []).length,
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-md mx-auto bg-white min-h-screen shadow-2xl relative overflow-hidden flex flex-col">
        <div className="bg-white/80 backdrop-blur-md sticky top-0 z-10 px-6 py-4 border-b border-gray-100 flex justify-between items-center">
          <h1 className="font-bold text-navy-900 cursor-pointer" onClick={() => setView(ViewState.DASHBOARD)}>TARUSHIRU</h1>
          <div className="w-8 h-8 bg-navy-900 rounded-full flex items-center justify-center text-white text-xs font-bold">
            {data.user?.name?.charAt(0).toUpperCase()}
          </div>
        </div>
        <main className="p-6 flex-1 overflow-y-auto">
          {view === ViewState.DASHBOARD && (
            <Dashboard data={data} onNavigate={handleDashboardNavigate} />
          )}
          {view === ViewState.JOURNAL && (
            <Journal
              entries={data.journal}
              onAddEntry={handleAddJournalEntry}
              onUpdateEntry={handleUpdateJournalEntry}
              onDeleteEntry={handleDeleteJournalEntry}
              profile={data.user}
              goals={data.goals}
              aiMemory={data.aiMemory}
            />
          )}
          {view === ViewState.MONEY && (
            <Money
              assets={data.assets}
              onUpdateAssets={(a) => setData((p) => ({ ...p, assets: a }))}
              moneyConfig={data.moneyConfig}
              onUpdateConfig={(c) => setData((p) => ({ ...p, moneyConfig: c }))}
              budgetProfile={data.budgetProfile}
              onUpdateBudget={(b) => setData((p) => ({ ...p, budgetProfile: b }))}
              profile={data.user}
              goals={data.goals}
            />
          )}
          {view === ViewState.GOALS && (
            <Goals
              goals={data.goals}
              onUpdateGoals={(g) => setData((p) => ({ ...p, goals: g }))}
              profile={data.user}
              recentJournal={recentJournal}
            />
          )}
          {view === ViewState.PROFILE && (
            <Profile
              profile={data.user}
              onUpdateProfile={(p) => setData((prev) => ({ ...prev, user: p }))}
              onResetData={() => { localStorage.removeItem('tarushiru_data'); window.location.reload(); }}
              onPreviewPublic={handlePreviewSelf}
              onImportData={handleImportData}
              goals={data.goals}
              onUpdateGoals={(g) => setData((prev) => ({ ...prev, goals: g }))}
              entries={data.journal}
            />
          )}

          {/* ====== v5: SELF HUB & 子画面 ====== */}
          {view === ViewState.SELF_HUB && (
            <SelfHub setView={setView} counts={counts} />
          )}
          {view === ViewState.MY_PROFILE && (
            <MyProfile
              entries={data.journal}
              profile={data.user}
              myProfile={myProfile}
              onUpdate={handleUpdateMyProfile}
            />
          )}
          {view === ViewState.INSIGHTS && (
            <Insights
              entries={data.journal}
              insights={data.insights || []}
              onUpdate={handleUpdateInsights}
            />
          )}
          {view === ViewState.IMPORT && (
            <ImportLife
              existingEntries={data.journal}
              batches={data.importBatches || []}
              onImport={handleImportBatch}
              onUndoBatch={handleUndoBatch}
              onSplitEntry={handleSplitEntry}
            />
          )}
          {view === ViewState.MEMORIES && (
            <Memories
              entries={data.journal}
              settings={data.memorySettings || {}}
              onUpdateSettings={handleUpdateMemorySettings}
            />
          )}
          {view === ViewState.CHRONICLE && (
            <Chronicle
              entries={data.journal}
              events={data.chronicle || []}
              profile={data.user}
              onUpdate={handleUpdateChronicle}
            />
          )}
          {view === ViewState.EVOLUTION && (
            <Evolution entries={data.journal} profile={data.user} />
          )}
          {view === ViewState.YEARLY_REVIEW && (
            <YearlyReview entries={data.journal} />
          )}
          {view === ViewState.EXPERIMENTS && (
            <Experiments
              experiments={data.experiments || []}
              entries={data.journal}
              onUpdate={handleUpdateExperiments}
            />
          )}
          {view === ViewState.INTEREST_MAP && (
            <InterestMap
              entries={data.journal}
              data={data.interestMap || { nodes: [] }}
              onUpdate={handleUpdateInterestMap}
            />
          )}
          {view === ViewState.LIFE_DESIGN && (
            <LifeDesign items={data.lifeDesign || []} onUpdate={handleUpdateLifeDesign} />
          )}
          {view === ViewState.DECISIONS && (
            <Decisions decisions={data.decisions || []} onUpdate={handleUpdateDecisions} />
          )}
          {view === ViewState.PEOPLE && (
            <People people={data.people || []} entries={data.journal} onUpdate={handleUpdatePeople} />
          )}
        </main>
        <Navigation currentView={view} setView={setView} onLogout={() => setView(ViewState.AUTH)} />
        <BackupReminder data={data} />
      </div>
    </div>
  );
}

export function AppShell() {
  return (
    <ToastProvider>
      <AppShellInner />
    </ToastProvider>
  );
}
