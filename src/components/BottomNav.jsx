import React from 'react';
import { Sparkles, BookOpen, MessageCircleHeart, Settings } from 'lucide-react';

const TABS = [
  { id: 'home', label: '星光主页', Icon: Sparkles },
  { id: 'kana', label: '五十音', Icon: BookOpen },
  { id: 'galgame', label: '剧场口语', Icon: MessageCircleHeart },
  { id: 'settings', label: '存档设置', Icon: Settings },
];

export default function BottomNav({ activeTab, onChange, mistakeCount = 0 }) {
  return (
    <nav className="bottom-nav" aria-label="主导航">
      {TABS.map(({ id, label, Icon }) => {
        const isActive = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            className={`nav-item ${isActive ? 'active' : ''}`}
            onClick={() => onChange(id)}
            aria-current={isActive ? 'page' : undefined}
          >
            <Icon size={21} strokeWidth={isActive ? 2.4 : 2} />
            <span>{label}</span>
            {id === 'home' && mistakeCount > 0 && (
              <span className="nav-dot" title={`待消灭错题 ${mistakeCount} 道`}>
                {mistakeCount > 99 ? '99' : mistakeCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
