import { UserProfile, JournalEntry, Goal, AIMemory, FocusTagData } from '@/types';

async function callApi(endpoint: string, body: unknown) {
  const response = await fetch(`/api/ai/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }

  return response.json();
}

export const analyzeJournalEntry = async (
  text: string,
  profile: UserProfile | null,
  pastEntries: JournalEntry[] = [],
  goals: Goal[] = [],
  aiMemory?: AIMemory,
  focusTags?: FocusTagData
) => {
  return callApi('analyze-journal', { text, profile, pastEntries, goals, aiMemory, focusTags });
};

export const analyzeCompatibility = async (
  myProfile: UserProfile,
  partnerProfile: UserProfile
) => {
  const data = await callApi('analyze-compatibility', { myProfile, partnerProfile });
  return data.result;
};

export const analyzeJournalTrends = async (
  entries: JournalEntry[],
  profile: UserProfile | null,
  timeframeLabel: string
) => {
  const data = await callApi('analyze-trends', { entries, profile, timeframeLabel });
  return data.result;
};

export const generateResume = async (profileData: UserProfile) => {
  const data = await callApi('generate-resume', { profileData });
  return data.result;
};

export const summarizeCareerProfile = async (profileData: UserProfile) => {
  const data = await callApi('summarize-career', { profileData });
  return data.result;
};

export const analyzePersonality = async (mbti: string, strengths: string[]) => {
  const data = await callApi('analyze-personality', { mbti, strengths });
  return data.result;
};

export const analyzeGeneticType = async (rawText: string) => {
  return callApi('analyze-genetic', { rawText });
};

export const analyzeAssetTrends = async (assets: unknown[], budget: unknown, profile?: UserProfile | null, goals?: unknown[], allocation?: unknown, simulation?: unknown) => {
  const data = await callApi('analyze-assets', { assets, budget, profile, goals, allocation, simulation });
  return data.result;
};

export const getGoalCoaching = async (goals: Goal[], profile?: UserProfile | null, recentJournal?: JournalEntry[]) => {
  const data = await callApi('goal-coaching', { goals, profile, recentJournal });
  return data.result;
};

export const autoParseProfile = async (rawText: string) => {
  return callApi('auto-profile', { rawText });
};

export const generateMonthlyReport = async (
  entries: JournalEntry[],
  profile: UserProfile | null,
  goals: Goal[],
  month: string
) => {
  const data = await callApi('analyze-monthly', { entries, profile, goals, month });
  return data.result;
};

export const generateWeeklyReport = async (
  entries: JournalEntry[],
  profile: UserProfile | null,
  goals: Goal[],
  weekLabel: string
) => {
  const data = await callApi('analyze-weekly', { entries, profile, goals, weekLabel });
  return data.result;
};

export const suggestTags = async (text: string): Promise<string[]> => {
  try {
    const data = await callApi('suggest-tags', { text });
    return data.tags || [];
  } catch {
    return [];
  }
};

export type DialogueMode = 'past_to_now' | 'future_to_now' | 'now_to_past' | 'now_to_future';

export const generateSelfDialogue = async (
  mode: DialogueMode,
  profile: UserProfile | null,
  pastEntries: JournalEntry[],
  goals: Goal[],
  yearsAgo?: number,
  yearsAhead?: number
) => {
  const data = await callApi('self-dialogue', { mode, profile, pastEntries, goals, yearsAgo, yearsAhead });
  return data.result as string;
};

export type LifeStoryTone = 'novel' | 'documentary' | 'myth' | 'warm';

export const generateLifeStory = async (
  profile: UserProfile | null,
  entries: JournalEntry[],
  goals: Goal[],
  tone: LifeStoryTone = 'novel'
) => {
  const data = await callApi('life-story', { profile, entries, goals, tone });
  return data.result as string;
};

export interface PatternAlert {
  severity: 'info' | 'warn';
  title: string;
  detail: string;
}
export interface PatternInsight {
  title: string;
  detail: string;
}

export const detectPatterns = async (
  entries: JournalEntry[],
  profile: UserProfile | null
): Promise<{ alerts: PatternAlert[]; insights: PatternInsight[] }> => {
  try {
    const data = await callApi('detect-patterns', { entries, profile });
    return { alerts: data.alerts || [], insights: data.insights || [] };
  } catch {
    return { alerts: [], insights: [] };
  }
};

// ====== v5 ======
export interface ProfileAnalysisItem {
  category: string;
  content: string;
  confidence: number;
  evidence: Array<{ entryId: string; date: string; excerpt: string }>;
}
export interface ProfileAnalysisResponse {
  items: ProfileAnalysisItem[];
  message?: string;
  usage?: { inputTokens: number; outputTokens: number; model: string };
}

export const analyzeMyProfile = async (
  entries: JournalEntry[],
  profile: UserProfile | null,
): Promise<ProfileAnalysisResponse> => {
  try {
    return await callApi('profile-analysis', {
      entries: entries.map((e) => ({ id: e.id, date: e.date, content: e.content, analysis: e.analysis })),
      profile: profile ? { name: profile.name, aiPersona: profile.aiPersona } : undefined,
    });
  } catch (e) {
    console.error('analyzeMyProfile failed', e);
    return { items: [] };
  }
};

export interface InsightItem {
  content: string;
  rationale: string;
  evidence: Array<{ entryId: string; date: string; excerpt: string }>;
}

export const generateInsights = async (
  entries: JournalEntry[],
): Promise<{ insights: InsightItem[]; period?: { from: string; to: string }; usage?: unknown }> => {
  try {
    return await callApi('insights-mine', {
      entries: entries.map((e) => ({ id: e.id, date: e.date, content: e.content, analysis: e.analysis })),
    });
  } catch (e) {
    console.error('generateInsights failed', e);
    return { insights: [] };
  }
};

export interface ChronicleEventRaw {
  date: string;
  kind: string;
  title: string;
  description: string;
  entryIds: string[];
}

export const extractChronicle = async (
  entries: JournalEntry[],
): Promise<{ events: ChronicleEventRaw[] }> => {
  try {
    return await callApi('chronicle-extract', {
      entries: entries.map((e) => ({ id: e.id, date: e.date, content: e.content })),
    });
  } catch (e) {
    console.error('extractChronicle failed', e);
    return { events: [] };
  }
};

export const compareEvolution = async (
  entries: JournalEntry[],
  periodA: { from: string; to: string; label: string },
  periodB: { from: string; to: string; label: string },
): Promise<{ changes: Array<{ aspect: string; before: string; after: string; evidence?: string }>; invariants: Array<{ aspect: string; content: string }>; narrative?: string }> => {
  try {
    const data = await callApi('evolution-compare', {
      entries: entries.map((e) => ({ id: e.id, date: e.date, content: e.content })),
      periodA, periodB,
    });
    return data;
  } catch (e) {
    console.error('compareEvolution failed', e);
    return { changes: [], invariants: [] };
  }
};

export const generateYearlyReview = async (
  entries: JournalEntry[],
  profile: UserProfile | null,
  year: string,
): Promise<{ summary: string; highlights: string[]; changes: string[]; growth: string[]; nextQuestion: string; symbolWord: string }> => {
  try {
    return await callApi('yearly-review', {
      entries: entries.map((e) => ({ id: e.id, date: e.date, content: e.content, analysis: e.analysis })),
      profile, year,
    });
  } catch (e) {
    console.error('generateYearlyReview failed', e);
    return { summary: '', highlights: [], changes: [], growth: [], nextQuestion: '', symbolWord: '' };
  }
};

export const reflectExperiment = async (
  experiment: { name: string; hypothesis: string; actions: string[]; metrics: string[] },
  linkedEntries: JournalEntry[],
): Promise<{ outcome: string; reflection: string; nextSteps: string[] }> => {
  try {
    return await callApi('experiment-reflect', {
      experiment,
      entries: linkedEntries.map((e) => ({ id: e.id, date: e.date, content: e.content })),
    });
  } catch (e) {
    console.error('reflectExperiment failed', e);
    return { outcome: '', reflection: '', nextSteps: [] };
  }
};

export const extractInterests = async (
  entries: JournalEntry[],
): Promise<{ nodes: Array<{ name: string; firstMentioned: string; lastMentioned: string; mentionCount: number; relatedEntryIds: string[]; status: 'active' | 'dormant' | 'past'; category?: string }>; connections?: Array<{ from: string; to: string; reason: string }> }> => {
  try {
    return await callApi('interest-extract', {
      entries: entries.map((e) => ({ id: e.id, date: e.date, content: e.content })),
    });
  } catch (e) {
    console.error('extractInterests failed', e);
    return { nodes: [] };
  }
};
