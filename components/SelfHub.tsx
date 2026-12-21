'use client';

import React from 'react';
import { ViewState } from '@/types';
import { User, Lightbulb, Clock, BookOpen, TrendingUp, Download, FlaskConical, Compass, Target, GitBranch, Users, Calendar } from 'lucide-react';

interface Props {
  setView: (view: ViewState) => void;
  counts: {
    profile: number; profileApproved: number;
    insights: number; chronicle: number;
    experiments: number; running: number;
    lifeDesign: number; decisions: number;
    people: number; interests: number;
    imports: number;
  };
}

interface Section {
  view: ViewState;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  description: string;
  color: string;
  badge?: string;
}

export const SelfHub: React.FC<Props> = ({ setView, counts }) => {
  const groups: Array<{ label: string; items: Section[] }> = [
    {
      label: '自分を知る',
      items: [
        { view: ViewState.MY_PROFILE, icon: User, title: 'MY PROFILE', description: '取扱説明書。価値観・強み・パターン', color: 'from-indigo-50 to-rose-50', badge: counts.profileApproved > 0 ? `承認 ${counts.profileApproved}` : counts.profile > 0 ? `${counts.profile}項目` : undefined },
        { view: ViewState.INSIGHTS, icon: Lightbulb, title: 'INSIGHTS', description: '横断的な発見・パターンの仮説', color: 'from-amber-50 to-rose-50', badge: counts.insights > 0 ? `${counts.insights}件` : undefined },
        { view: ViewState.EVOLUTION, icon: TrendingUp, title: 'MY EVOLUTION', description: '期間を比較して変化と不変を見る', color: 'from-blue-50 to-indigo-50' },
        { view: ViewState.INTEREST_MAP, icon: Compass, title: 'INTEREST MAP', description: '興味関心の広がりと変遷', color: 'from-amber-50 to-indigo-50', badge: counts.interests > 0 ? `${counts.interests}個` : undefined },
      ],
    },
    {
      label: '人生・思い出',
      items: [
        { view: ViewState.MEMORIES, icon: Clock, title: 'MEMORIES', description: '過去の自分と再会する', color: 'from-rose-50 to-amber-50' },
        { view: ViewState.CHRONICLE, icon: BookOpen, title: 'MY CHRONICLE', description: '人生の年表', color: 'from-indigo-50 to-rose-50', badge: counts.chronicle > 0 ? `${counts.chronicle}件` : undefined },
        { view: ViewState.YEARLY_REVIEW, icon: Calendar, title: 'YEARLY REVIEW', description: '1年の振り返りを美しく', color: 'from-amber-50 to-rose-50' },
        { view: ViewState.PEOPLE, icon: Users, title: 'PEOPLE', description: '大切な人との関わりを残す', color: 'from-rose-50 to-indigo-50', badge: counts.people > 0 ? `${counts.people}人` : undefined },
      ],
    },
    {
      label: '実験・実践',
      items: [
        { view: ViewState.EXPERIMENTS, icon: FlaskConical, title: 'MY EXPERIMENTS', description: '仮説を立て、人生で検証する', color: 'from-emerald-50 to-indigo-50', badge: counts.running > 0 ? `実行中 ${counts.running}` : counts.experiments > 0 ? `${counts.experiments}件` : undefined },
        { view: ViewState.LIFE_DESIGN, icon: Target, title: 'LIFE DESIGN', description: 'これからの人生を設計する', color: 'from-rose-50 to-amber-50', badge: counts.lifeDesign > 0 ? `${counts.lifeDesign}件` : undefined },
        { view: ViewState.DECISIONS, icon: GitBranch, title: 'DECISIONS', description: '意思決定を記録し、振り返る', color: 'from-indigo-50 to-rose-50', badge: counts.decisions > 0 ? `${counts.decisions}件` : undefined },
        { view: ViewState.IMPORT, icon: Download, title: 'IMPORT YOUR LIFE', description: '過去の記録を取り込む', color: 'from-emerald-50 to-indigo-50', badge: counts.imports > 0 ? `${counts.imports}バッチ` : undefined },
      ],
    },
  ];

  return (
    <div className="space-y-6 pb-32">
      <div>
        <h2 className="text-xl font-bold text-navy-900 mb-1">自分を、知る</h2>
        <p className="text-xs text-gray-500">
          日記から育つ、あなただけの自己理解の地図。
        </p>
      </div>

      {groups.map((group) => (
        <div key={group.label}>
          <div className="text-xs font-semibold text-gray-500 mb-2 ml-1">{group.label}</div>
          <div className="grid grid-cols-2 gap-2">
            {group.items.map((item) => (
              <button
                key={item.view}
                onClick={() => setView(item.view)}
                className={`bg-gradient-to-br ${item.color} rounded-xl p-3 text-left hover:scale-[1.02] transition-transform relative`}
              >
                <item.icon size={18} className="text-navy-900 mb-2" />
                <div className="text-xs font-semibold text-navy-900 mb-0.5">{item.title}</div>
                <div className="text-[10px] text-gray-600 leading-snug">{item.description}</div>
                {item.badge && (
                  <div className="absolute top-2 right-2 bg-white/80 text-[9px] px-1.5 py-0.5 rounded text-navy-900 font-medium">
                    {item.badge}
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
