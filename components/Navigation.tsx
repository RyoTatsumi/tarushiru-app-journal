'use client';

import React from 'react';
import { Home, Book, Compass, Target, User, LogOut } from 'lucide-react';
import { ViewState } from '@/types';

interface NavigationProps {
  currentView: ViewState;
  setView: (view: ViewState) => void;
  onLogout: () => void;
}

// 「自分を知る」ハブに含まれる画面
const SELF_HUB_VIEWS = new Set<ViewState>([
  ViewState.SELF_HUB,
  ViewState.MY_PROFILE,
  ViewState.INSIGHTS,
  ViewState.IMPORT,
  ViewState.MEMORIES,
  ViewState.CHRONICLE,
  ViewState.EVOLUTION,
  ViewState.EXPERIMENTS,
  ViewState.INTEREST_MAP,
  ViewState.LIFE_DESIGN,
  ViewState.DECISIONS,
  ViewState.PEOPLE,
  ViewState.YEARLY_REVIEW,
]);

export const Navigation: React.FC<NavigationProps> = ({ currentView, setView, onLogout }) => {
  const navItems = [
    { view: ViewState.DASHBOARD, icon: Home, label: 'ホーム' },
    { view: ViewState.JOURNAL, icon: Book, label: '日記' },
    { view: ViewState.SELF_HUB, icon: Compass, label: '自分を知る', isHub: true },
    { view: ViewState.GOALS, icon: Target, label: '目標' },
    { view: ViewState.PROFILE, icon: User, label: 'MY' },
  ];

  const isActive = (view: ViewState, isHub?: boolean) => {
    if (isHub) return SELF_HUB_VIEWS.has(currentView);
    return currentView === view;
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 pb-safe pt-2 px-3 flex justify-between items-center shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-50 h-20">
      {navItems.map((item) => {
        const active = isActive(item.view, item.isHub);
        return (
          <button
            key={item.view}
            onClick={() => setView(item.view)}
            className={`flex flex-col items-center space-y-1 w-13 transition-colors ${
              active ? 'text-navy-900' : 'text-gray-400 hover:text-navy-500'
            }`}
          >
            <item.icon size={22} strokeWidth={active ? 2.5 : 2} />
            <span className="text-[9px] font-medium">{item.label}</span>
          </button>
        );
      })}
      <button
        onClick={onLogout}
        className="flex flex-col items-center space-y-1 w-13 text-gray-400 hover:text-red-500 transition-colors"
      >
        <LogOut size={22} strokeWidth={2} />
        <span className="text-[9px] font-medium">終了</span>
      </button>
    </div>
  );
};
