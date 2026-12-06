import React, { useState, useEffect, useCallback, useRef } from 'react';
import StarfieldBg from './components/StarfieldBg';
import StarBurst from './components/StarBurst';
import BottomNav from './components/BottomNav';
import HomeView from './components/HomeView';
import KanaView from './components/KanaView';
import GalgameView from './components/GalgameView';
import SettingsView from './components/SettingsView';
import {
  loadProgress,
  saveProgress,
  createDefaultState,
  touchDailyStreak,
} from './utils/storage';
import { unlockSpeechAudio, setPreferredVoiceURI } from './utils/speech';

export default function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [progress, setProgress] = useState(() => {
    const loaded = loadProgress();
    setPreferredVoiceURI(loaded.settings?.voiceURI || '');
    return loaded;
  });
  const [burst, setBurst] = useState(null);
  const [kanaMistakeTrigger, setKanaMistakeTrigger] = useState(false);
  const [phraseMistakeTrigger, setPhraseMistakeTrigger] = useState(false);
  const burstTimerRef = useRef(null);

  // 自动持久化至 localStorage 并同步用户偏好的日语声线
  useEffect(() => {
    setPreferredVoiceURI(progress.settings?.voiceURI || '');
    saveProgress(progress);
  }, [progress]);

  // 首次点击任意区域时解锁 iOS Safari 语音引擎
  useEffect(() => {
    const handleFirstGesture = () => {
      unlockSpeechAudio();
      window.removeEventListener('pointerdown', handleFirstGesture);
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    return () => window.removeEventListener('pointerdown', handleFirstGesture);
  }, []);

  const triggerBurst = useCallback((label = '') => {
    if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
    setBurst({ id: Date.now() + Math.random(), label });
    burstTimerRef.current = setTimeout(() => {
      setBurst(null);
    }, 960);
  }, []);

  const handleRecordKanaResult = useCallback((kanaId, isCorrect) => {
    setProgress((prev) => {
      const next = touchDailyStreak(prev);
      const key = `kana:${kanaId}`;
      const curMastery = next.kanaMastery[kanaId] || 0;
      const curMistake = next.mistakes[key] || 0;

      const updatedMistakes = { ...next.mistakes };
      if (isCorrect) {
        if (curMistake <= 1) delete updatedMistakes[key];
        else updatedMistakes[key] = curMistake - 1;
      } else {
        updatedMistakes[key] = Math.min(8, curMistake + 1);
      }

      return {
        ...next,
        xp: next.xp + (isCorrect ? 12 : 2),
        affinity: next.affinity + (isCorrect ? 3 : 0),
        kanaMastery: {
          ...next.kanaMastery,
          [kanaId]: isCorrect ? Math.min(3, curMastery + 1) : Math.max(0, curMastery - 1),
        },
        mistakes: updatedMistakes,
      };
    });
  }, []);

  const handleMarkRowCleared = useCallback((rowId) => {
    setProgress((prev) => {
      if (prev.clearedRows.includes(rowId)) return prev;
      return {
        ...prev,
        clearedRows: [...prev.clearedRows, rowId],
        xp: prev.xp + 30,
        affinity: prev.affinity + 10,
      };
    });
  }, []);

  const handleRecordPhraseResult = useCallback((phraseId, passed, scorePercent) => {
    setProgress((prev) => {
      const next = touchDailyStreak(prev);
      const key = `phrase:${phraseId}`;
      const prevStat = next.phraseProgress[phraseId] || { count: 0, bestScore: 0, mastered: false };
      const curMistake = next.mistakes[key] || 0;

      const updatedMistakes = { ...next.mistakes };
      if (passed) {
        delete updatedMistakes[key];
      } else {
        updatedMistakes[key] = Math.min(6, curMistake + 1);
      }

      return {
        ...next,
        xp: next.xp + (passed ? 15 : 3),
        affinity: next.affinity + (passed ? 6 : 1),
        phraseProgress: {
          ...next.phraseProgress,
          [phraseId]: {
            count: prevStat.count + 1,
            bestScore: Math.max(prevStat.bestScore, scorePercent || 0),
            mastered: prevStat.mastered || passed,
          },
        },
        mistakes: updatedMistakes,
      };
    });
  }, []);

  const handleToggleFavorite = useCallback((phraseId) => {
    setProgress((prev) => {
      const exists = prev.favorites.includes(phraseId);
      return {
        ...prev,
        favorites: exists
          ? prev.favorites.filter((id) => id !== phraseId)
          : [...prev.favorites, phraseId],
      };
    });
  }, []);

  const handleUpdateSettings = useCallback((patch) => {
    setProgress((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const handleImportProgress = useCallback((nextState) => {
    setProgress(nextState);
  }, []);

  const handleResetProgress = useCallback(() => {
    setProgress(createDefaultState());
    triggerBurst('本地进度已重置');
  }, [triggerBurst]);

  const handleStartMistakeDrill = useCallback((type) => {
    if (type === 'kana') {
      setKanaMistakeTrigger(true);
      setActiveTab('kana');
    } else {
      setPhraseMistakeTrigger(true);
      setActiveTab('galgame');
    }
  }, []);

  const totalMistakeCount = Object.values(progress.mistakes || {}).filter((v) => v > 0).length;

  return (
    <div className="app-shell">
      <StarfieldBg />
      <StarBurst burst={burst} />

      <main className={`app-main ${activeTab === 'galgame' ? 'galgame-main' : ''}`}>
        {activeTab === 'home' && (
          <HomeView
            progress={progress}
            onNavigate={setActiveTab}
            onStartMistakeDrill={handleStartMistakeDrill}
          />
        )}

        {activeTab === 'kana' && (
          <KanaView
            progress={progress}
            initialMistakeDrill={kanaMistakeTrigger}
            onClearMistakeDrillFlag={() => setKanaMistakeTrigger(false)}
            onRecordKanaResult={handleRecordKanaResult}
            onMarkRowCleared={handleMarkRowCleared}
            onTriggerBurst={triggerBurst}
          />
        )}

        {activeTab === 'galgame' && (
          <GalgameView
            progress={progress}
            initialMistakeFilter={phraseMistakeTrigger}
            onClearMistakeFilterFlag={() => setPhraseMistakeTrigger(false)}
            onRecordPhraseResult={handleRecordPhraseResult}
            onToggleFavorite={handleToggleFavorite}
            onTriggerBurst={triggerBurst}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            progress={progress}
            onUpdateSettings={handleUpdateSettings}
            onImportProgress={handleImportProgress}
            onResetProgress={handleResetProgress}
            onTriggerBurst={triggerBurst}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onChange={setActiveTab}
        mistakeCount={totalMistakeCount}
      />
    </div>
  );
}
