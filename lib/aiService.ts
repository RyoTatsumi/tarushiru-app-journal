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
