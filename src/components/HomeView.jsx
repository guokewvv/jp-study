import React, { useState } from 'react';
import {
  Flame,
  Heart,
  Sparkles,
  BookOpen,
  MessageCircleHeart,
  Zap,
  ChevronRight,
  Volume2,
} from 'lucide-react';
import AnimeCharacter from './AnimeCharacter';
import { ALL_KANA } from '../data/kanaData';
import { PHRASES } from '../data/phraseData';
import { getAffinityInfo } from '../utils/storage';
import { playGreetingAudio, unlockSpeechAudio } from '../utils/speech';

const GREETINGS = [
  { id: 'g01', jp: 'おはよう！今日も一緒に頑張ろうね！', zh: '早安！今天也要一起加油哦！', mood: 'happy' },
  { id: 'g02', jp: '先輩、待ってたよ！', zh: '前辈，我一直在等你呢！', mood: 'excited' },
  { id: 'g03', jp: '少しずつで大丈夫だよ。', zh: '一点一点慢慢来就没关系的哦。', mood: 'gentle' },
  { id: 'g04', jp: '星が綺麗だね、日本語の勉強を始めよう！', zh: '今晚星光真美，我们开始学日语吧！', mood: 'happy' },
  { id: 'g05', jp: 'えへへ、タッチしてくれて嬉しいな。', zh: '诶嘿嘿，谢谢你来找我聊天！', mood: 'shy' },
];

export default function HomeView({ progress, onNavigate, onStartMistakeDrill }) {
  const [greetIdx, setGreetIdx] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [bounceKey, setBounceKey] = useState(0);

  const affinityInfo = getAffinityInfo(progress.affinity);
  const masteredKanaCount = ALL_KANA.filter((k) => (progress.kanaMastery[k.id] || 0) >= 2).length;
  const practicedPhraseCount = PHRASES.filter((p) => progress.phraseProgress[p.id]?.count > 0).length;

  const kanaMistakeCount = Object.entries(progress.mistakes || {}).filter(
    ([k, v]) => k.startsWith('kana:') && v > 0
  ).length;
  const phraseMistakeCount = Object.entries(progress.mistakes || {}).filter(
    ([k, v]) => k.startsWith('phrase:') && v > 0
  ).length;
  const totalMistakes = kanaMistakeCount + phraseMistakeCount;

  const currentGreeting = GREETINGS[greetIdx];

  const handleTapSora = () => {
    unlockSpeechAudio();
    const nextIdx = (greetIdx + 1) % GREETINGS.length;
    const line = GREETINGS[nextIdx];
    setGreetIdx(nextIdx);
    setBounceKey((k) => k + 1);
    playGreetingAudio(line.id, line.jp, {
      rate: progress.settings.speechRate || 1.0,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* 顶部星夜状态栏 */}
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={17} color="#7ce8ff" />
            <h1 style={{ fontSize: 19, fontWeight: 800, letterSpacing: '0.02em' }}>星语日语</h1>
          </div>
          <p style={{ fontSize: 11.5, color: 'var(--text-dim)', marginTop: 1 }}>
            Hoshigo · 零基础星空物语
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="pill-badge gold">
            <Flame size={13} fill="#ffd66b" />
            {progress.streak.count}天连胜
          </span>
          <span className="pill-badge cyan">✦ {progress.xp}</span>
        </div>
      </header>

      {/* GalGame 看板娘互动卡片 */}
      <section className="glass-card glass-card-glow" style={{ padding: '16px 16px 14px', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <AnimeCharacter
            mood={currentGreeting.mood}
            isSpeaking={isSpeaking}
            size={122}
            bounceKey={bounceKey}
            onClick={handleTapSora}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <span className="pill-badge sakura" style={{ fontSize: 11, padding: '3px 9px' }}>
                <Heart size={11} fill="#ff8ec7" />
                Lv.{affinityInfo.lv} {affinityInfo.title}
              </span>
              <span style={{ fontSize: 11, color: 'var(--sakura)', fontWeight: 700 }}>
                ♥ {affinityInfo.affinity}
              </span>
            </div>

            <div className="progress-track" style={{ marginBottom: 10 }}>
              <div className="progress-fill" style={{ width: `${affinityInfo.progress}%` }} />
            </div>

            <button
              type="button"
              onClick={handleTapSora}
              style={{
                width: '100%',
                textAlign: 'left',
                padding: '9px 11px',
                borderRadius: 14,
                background: 'rgba(8, 15, 38, 0.72)',
                border: '1px solid rgba(124, 232, 255, 0.25)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#fff', lineHeight: 1.4 }}>
                  「{currentGreeting.jp}」
                </span>
                <Volume2 size={14} color={isSpeaking ? '#ff8ec7' : '#7ce8ff'} style={{ flexShrink: 0 }} />
              </div>
              <p style={{ fontSize: 11.5, color: 'var(--text-sub)', marginTop: 3 }}>
                {currentGreeting.zh}
              </p>
            </button>
          </div>
        </div>
      </section>

      {/* 双模块进度卡片 */}
      <section style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <button
          type="button"
          className="glass-card"
          onClick={() => onNavigate('kana')}
          style={{ padding: 14, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 8 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: 12,
                background: 'rgba(124, 232, 255, 0.14)',
                border: '1px solid rgba(124, 232, 255, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--cyan)',
              }}
            >
              <BookOpen size={18} />
            </span>
            <ChevronRight size={16} color="var(--text-dim)" />
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 800 }}>五十音闯关</div>
            <div style={{ fontSize: 12, color: 'var(--text-sub)', marginTop: 2 }}>
              已掌握 <strong style={{ color: 'var(--cyan)' }}>{masteredKanaCount}</strong> / 46 音
            </div>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${Math.round((masteredKanaCount / 46) * 100)}%` }}
            />
          </div>
        </button>

        <button
          type="button"
          className="glass-card"
          onClick={() => onNavigate('galgame')}
          style={{ padding: 14, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 8 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: 12,
                background: 'rgba(255, 142, 199, 0.14)',
                border: '1px solid rgba(255, 142, 199, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--sakura)',
              }}
            >
              <MessageCircleHeart size={18} />
            </span>
            <ChevronRight size={16} color="var(--text-dim)" />
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 800 }}>剧场口语库</div>
            <div style={{ fontSize: 12, color: 'var(--text-sub)', marginTop: 2 }}>
              已练习 <strong style={{ color: 'var(--sakura)' }}>{practicedPhraseCount}</strong> / 60 句
            </div>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${Math.round((practicedPhraseCount / 60) * 100)}%` }}
            />
          </div>
        </button>
      </section>

      {/* 错题本加权特训卡片 */}
      <section
        className="glass-card"
        style={{
          padding: 15,
          borderColor: totalMistakes > 0 ? 'rgba(251, 113, 133, 0.38)' : 'var(--glass-border)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 14,
                background:
                  totalMistakes > 0 ? 'rgba(251, 113, 133, 0.16)' : 'rgba(74, 222, 128, 0.14)',
                border: `1px solid ${
                  totalMistakes > 0 ? 'rgba(251, 113, 133, 0.4)' : 'rgba(74, 222, 128, 0.34)'
                }`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: totalMistakes > 0 ? 'var(--coral)' : 'var(--emerald)',
                flexShrink: 0,
              }}
            >
              <Zap size={19} />
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800 }}>
                智能错题加权本
                {totalMistakes > 0 && (
                  <span style={{ color: 'var(--coral)', marginLeft: 6 }}>({totalMistakes})</span>
                )}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-sub)', marginTop: 2 }}>
                {totalMistakes > 0
                  ? `假名 ${kanaMistakeCount} 项 · 口语 ${phraseMistakeCount} 句（自动高频复现）`
                  : '目前没有待消灭的错题，继续保持星光状态 ✨'}
              </div>
            </div>
          </div>
        </div>

        {totalMistakes > 0 && (
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            {kanaMistakeCount > 0 && (
              <button
                type="button"
                className="btn-glass"
                style={{ flex: 1, minHeight: 42, fontSize: 13 }}
                onClick={() => onStartMistakeDrill('kana')}
              >
                消灭假名错题 ({kanaMistakeCount})
              </button>
            )}
            {phraseMistakeCount > 0 && (
              <button
                type="button"
                className="btn-glass"
                style={{ flex: 1, minHeight: 42, fontSize: 13 }}
                onClick={() => onStartMistakeDrill('phrase')}
              >
                复习口语错题 ({phraseMistakeCount})
              </button>
            )}
          </div>
        )}
      </section>

      {/* 下半屏单手大拇指快捷入口 */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
        <button
          type="button"
          className="btn-sakura"
          style={{ width: '100%' }}
          onClick={() => {
            unlockSpeechAudio();
            onNavigate('galgame');
          }}
        >
          <MessageCircleHeart size={19} />
          进入 GalGame 剧场 · 跟读判分
        </button>

        <button
          type="button"
          className="btn-primary"
          style={{ width: '100%' }}
          onClick={() => {
            unlockSpeechAudio();
            onNavigate('kana');
          }}
        >
          <BookOpen size={19} />
          五十音从零闯关（46 清音）
        </button>
      </section>
    </div>
  );
}
