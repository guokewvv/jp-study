import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Volume2,
  Mic,
  Square,
  Heart,
  Flame,
  ChevronLeft,
  ChevronRight,
  Star,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
} from 'lucide-react';
import AnimeCharacter from './AnimeCharacter';
import { PHRASES, PHRASE_CATEGORIES } from '../data/phraseData';
import {
  playPhraseAudio,
  stopSpeaking,
  playChime,
  unlockSpeechAudio,
  isRecognitionSupported,
  startJapaneseRecognition,
} from '../utils/speech';
import { evaluateShadowing } from '../utils/matcher';
import { getAffinityInfo } from '../utils/storage';

export default function GalgameView({
  progress,
  initialMistakeFilter = false,
  onClearMistakeFilterFlag,
  onRecordPhraseResult,
  onToggleFavorite,
  onTriggerBurst,
}) {
  const [category, setCategory] = useState('all');
  const [index, setIndex] = useState(0);
  const [rate, setRate] = useState(progress.settings.speechRate || 1.0);
  const [showHelper, setShowHelper] = useState(progress.settings.showRomaji !== false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [bounceKey, setBounceKey] = useState(0);

  // 多邻国同款跟读判分状态
  const recognitionSupported = useMemo(() => isRecognitionSupported(), []);
  const recognitionRef = useRef(null);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [shadowResult, setShadowResult] = useState(null);
  const [micError, setMicError] = useState('');

  useEffect(() => {
    if (initialMistakeFilter) {
      setCategory('mistakes');
      setIndex(0);
      onClearMistakeFilterFlag?.();
    }
  }, [initialMistakeFilter, onClearMistakeFilterFlag]);

  // 清理录音与语音
  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  const filteredPhrases = useMemo(() => {
    if (category === 'all') return PHRASES;
    if (category === 'favorites') {
      const favs = PHRASES.filter((p) => progress.favorites.includes(p.id));
      return favs.length > 0 ? favs : PHRASES;
    }
    if (category === 'mistakes') {
      const mis = PHRASES.filter((p) => (progress.mistakes?.[`phrase:${p.id}`] || 0) > 0);
      return mis.length > 0 ? mis : PHRASES;
    }
    return PHRASES.filter((p) => p.category === category);
  }, [category, progress.favorites, progress.mistakes]);

  const safeIndex = index >= filteredPhrases.length ? 0 : index;
  const phrase = filteredPhrases[safeIndex] || PHRASES[0];

  const isFav = progress.favorites.includes(phrase.id);
  const phraseStat = progress.phraseProgress[phrase.id];
  const affinityInfo = getAffinityInfo(progress.affinity);
  const phraseMistakeCount = Object.entries(progress.mistakes || {}).filter(
    ([k, v]) => k.startsWith('phrase:') && v > 0
  ).length;

  // 切换台词时重置当条跟读状态
  const resetShadowState = () => {
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setIsListening(false);
    setInterimText('');
    setShadowResult(null);
    setMicError('');
  };

  const handleSpeak = (customRate) => {
    unlockSpeechAudio();
    const targetRate = customRate ?? rate;
    setBounceKey((k) => k + 1);
    playPhraseAudio(phrase.id, phrase.jp, {
      rate: targetRate,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const handleStep = (delta) => {
    unlockSpeechAudio();
    resetShadowState();
    const nextIdx = (safeIndex + delta + filteredPhrases.length) % filteredPhrases.length;
    setIndex(nextIdx);
    const nextPhrase = filteredPhrases[nextIdx];
    setBounceKey((k) => k + 1);
    // 像推 GalGame 剧情一样自动朗读下一句
    playPhraseAudio(nextPhrase.id, nextPhrase.jp, {
      rate,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const handleToggleMic = () => {
    unlockSpeechAudio();
    if (!recognitionSupported) {
      // 平滑降级：纯听读打卡模式
      playChime('correct', progress.settings.soundEffects);
      onRecordPhraseResult(phrase.id, true, 100);
      setShadowResult({
        passed: true,
        percent: 100,
        tier: 'great',
        bestTranscript: phrase.jp,
        badge: '听读打卡完成 ✨',
        hint: '已记录本次口语练习并提升好感度！',
      });
      onTriggerBurst('口语听读 +15 XP · ♥+5');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    setMicError('');
    setShadowResult(null);
    setInterimText('');

    const session = startJapaneseRecognition({
      onStart: () => {
        setIsListening(true);
      },
      onInterim: (text) => {
        setInterimText(text);
      },
      onResult: (alternatives) => {
        const evalRes = evaluateShadowing(alternatives, phrase);
        setShadowResult(evalRes);
        setInterimText(evalRes.bestTranscript);
        setBounceKey((k) => k + 1);

        if (evalRes.passed) {
          playChime('correct', progress.settings.soundEffects);
          onRecordPhraseResult(phrase.id, true, evalRes.percent);
          onTriggerBurst(`发音很棒 ${evalRes.percent}% · ♥+6`);
        } else {
          playChime('wrong', progress.settings.soundEffects);
          onRecordPhraseResult(phrase.id, false, evalRes.percent);
        }
      },
      onError: (code) => {
        setIsListening(false);
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setMicError('未获得麦克风权限，请在浏览器设置中允许麦克风，或直接使用纯听读模式');
        } else if (code === 'no-speech') {
          setMicError('没有检测到人声，请靠近手机麦克风再试一次');
        } else if (code !== 'aborted') {
          setMicError('语音识别暂时中断，请再点一次麦克风重试');
        }
      },
      onEnd: () => {
        setIsListening(false);
      },
    });

    recognitionRef.current = session;
  };

  // 根据跟读结果动态切换角色表情
  const activeMood = shadowResult
    ? shadowResult.passed
      ? 'excited'
      : 'gentle'
    : phrase.mood;

  const showKanjiReading = phrase.jp !== phrase.kana;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 8 }}>
      {/* 顶部分类胶囊栏 */}
      <div className="h-scroll" role="tablist" aria-label="口语分类">
        {PHRASE_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`pill-badge ${category === cat.id ? 'cyan' : ''}`}
            style={{
              background:
                category === cat.id ? 'rgba(124, 232, 255, 0.2)' : 'rgba(15, 25, 58, 0.72)',
            }}
            onClick={() => {
              resetShadowState();
              setCategory(cat.id);
              setIndex(0);
            }}
          >
            {cat.label}
          </button>
        ))}
        <button
          type="button"
          className={`pill-badge ${category === 'favorites' ? 'gold' : ''}`}
          onClick={() => {
            resetShadowState();
            setCategory('favorites');
            setIndex(0);
          }}
        >
          ★ 收藏({progress.favorites.length})
        </button>
        {phraseMistakeCount > 0 && (
          <button
            type="button"
            className="pill-badge"
            style={{
              color: category === 'mistakes' ? '#fff' : '#fda4af',
              borderColor: 'rgba(251, 113, 133, 0.48)',
              background:
                category === 'mistakes'
                  ? 'rgba(251, 113, 133, 0.32)'
                  : 'rgba(251, 113, 133, 0.12)',
            }}
            onClick={() => {
              resetShadowState();
              setCategory('mistakes');
              setIndex(0);
            }}
          >
            ⚡ 错题({phraseMistakeCount})
          </button>
        )}
      </div>

      {/* 好感度 + 连胜 + 章节编号 HUD */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="pill-badge sakura" style={{ fontSize: 11, padding: '4px 9px' }}>
            <Heart size={11} fill="#ff8ec7" />
            Lv.{affinityInfo.lv} · ♥{affinityInfo.affinity}
          </span>
          <span className="pill-badge gold" style={{ fontSize: 11, padding: '4px 9px' }}>
            <Flame size={11} fill="#ffd66b" />
            {progress.streak.count}天
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 11.5, color: 'var(--text-sub)', fontWeight: 700 }}>
            {safeIndex + 1} / {filteredPhrases.length}
          </span>
          <button
            type="button"
            onClick={() => onToggleFavorite(phrase.id)}
            aria-label={isFav ? '取消收藏' : '收藏台词'}
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              background: isFav ? 'rgba(255, 214, 107, 0.18)' : 'rgba(18, 30, 66, 0.72)',
              border: `1px solid ${isFav ? 'rgba(255, 214, 107, 0.5)' : 'rgba(148, 197, 255, 0.22)'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: isFav ? 'var(--gold)' : 'var(--text-dim)',
            }}
          >
            <Star size={15} fill={isFav ? '#ffd66b' : 'none'} />
          </button>
        </div>
      </div>

      {/* 上半区：GalGame 角色舞台 + 场景标语 + 跟读实时识别气泡 */}
      <div className="galgame-stage">
        {/* 剧情场景描述 */}
        <div
          style={{
            padding: '5px 12px',
            borderRadius: 999,
            background: 'rgba(10, 18, 44, 0.76)',
            border: '1px solid rgba(148, 197, 255, 0.22)',
            fontSize: 11.5,
            color: 'var(--text-sub)',
            textAlign: 'center',
            maxWidth: '96%',
            marginBottom: 4,
          }}
        >
          ✦ {phrase.scene}
        </div>

        {/* 二次元女主角立绘 */}
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'center', marginBottom: -14 }}>
          <AnimeCharacter
            mood={activeMood}
            isSpeaking={isSpeaking}
            size={172}
            bounceKey={bounceKey}
            onClick={() => handleSpeak()}
          />
          {phraseStat?.mastered && (
            <span
              className="pill-badge"
              style={{
                position: 'absolute',
                top: 10,
                right: -12,
                fontSize: 10.5,
                padding: '3px 8px',
                color: '#86efac',
                borderColor: 'rgba(74, 222, 128, 0.45)',
                background: 'rgba(14, 42, 30, 0.84)',
              }}
            >
              <CheckCircle2 size={11} /> 已通关
            </span>
          )}
        </div>

        {/* 实时跟读识别 / 判分反馈悬浮条 */}
        {(isListening || shadowResult || micError) && (
          <div
            className="glass-card"
            style={{
              width: '100%',
              padding: '9px 13px',
              marginBottom: 14,
              borderRadius: 16,
              borderColor: isListening
                ? 'rgba(251, 113, 133, 0.65)'
                : shadowResult?.passed
                ? 'rgba(74, 222, 128, 0.6)'
                : 'rgba(251, 113, 133, 0.5)',
              background: isListening
                ? 'rgba(42, 16, 36, 0.85)'
                : shadowResult?.passed
                ? 'rgba(12, 42, 32, 0.86)'
                : 'rgba(44, 18, 36, 0.86)',
            }}
          >
            {isListening ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: '#fda4af' }}>
                  🎙️ 正在聆听日语跟读…
                </span>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>
                  {interimText || '请开口说这句台词'}
                </span>
              </div>
            ) : micError ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: '#fecdd3' }}>
                <AlertCircle size={15} style={{ flexShrink: 0 }} />
                <span>{micError}</span>
              </div>
            ) : (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span
                    style={{
                      fontSize: 13.5,
                      fontWeight: 800,
                      color: shadowResult.passed ? '#86efac' : '#fda4af',
                    }}
                  >
                    {shadowResult.badge}
                  </span>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 800,
                      color: shadowResult.passed ? 'var(--gold)' : 'var(--text-sub)',
                    }}
                  >
                    匹配度 {shadowResult.percent}%
                  </span>
                </div>
                {shadowResult.bestTranscript && (
                  <div style={{ fontSize: 12, color: '#e2ecff', marginTop: 3 }}>
                    识别结果：「<strong>{shadowResult.bestTranscript}</strong>」
                    <span style={{ color: 'var(--text-sub)', marginLeft: 6 }}>{shadowResult.hint}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 下半屏：经典日式 GalGame 半透明对话框（点击台词即播放语音） */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, position: 'relative', zIndex: 4 }}>
        <button
          type="button"
          className={`galgame-dialogue-box ${isSpeaking ? 'speaking' : ''}`}
          onClick={() => handleSpeak()}
        >
          <span className="galgame-nameplate">
            <Sparkles size={11} />
            星野 ソラ
          </span>

          {/* 平假名注音行 */}
          {showHelper && showKanjiReading && (
            <div style={{ fontSize: 12.5, color: 'var(--cyan)', fontWeight: 600, marginBottom: 2 }}>
              {phrase.kana}
            </div>
          )}

          {/* 日语主台词 */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <div style={{ fontSize: 23, fontWeight: 800, lineHeight: 1.32, color: '#ffffff' }}>
              「{phrase.jp}」
            </div>
            <Volume2
              size={20}
              color={isSpeaking ? '#ff8ec7' : '#7ce8ff'}
              style={{ flexShrink: 0 }}
            />
          </div>

          {/* 罗马音 */}
          {showHelper && (
            <div style={{ fontSize: 12.5, color: '#9cc5ff', marginTop: 4, letterSpacing: '0.02em' }}>
              {phrase.romaji}
            </div>
          )}

          {/* 中文释义 + 推剧情光标 */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: 8,
              paddingTop: 8,
              borderTop: '1px solid rgba(148, 197, 255, 0.16)',
            }}
          >
            <span style={{ fontSize: 14, fontWeight: 600, color: '#dbe8ff' }}>{phrase.zh}</span>
            <span className="galgame-caret" title="点击对话框播放语音">
              点击朗读 ▼
            </span>
          </div>
        </button>

        {/* 语速与辅助控制条 */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 0.9fr', gap: 8 }}>
          <button
            type="button"
            className={`btn-glass ${rate === 1.0 ? 'active' : ''}`}
            style={{ minHeight: 40, fontSize: 12.5 }}
            onClick={() => {
              setRate(1.0);
              handleSpeak(1.0);
            }}
          >
            1.0x 正常
          </button>
          <button
            type="button"
            className={`btn-glass ${rate === 0.75 ? 'active' : ''}`}
            style={{ minHeight: 40, fontSize: 12.5 }}
            onClick={() => {
              setRate(0.75);
              handleSpeak(0.75);
            }}
          >
            0.75x 慢速
          </button>
          <button
            type="button"
            className="btn-glass"
            style={{ minHeight: 40, fontSize: 12 }}
            onClick={() => setShowHelper((v) => !v)}
          >
            {showHelper ? <Eye size={14} /> : <EyeOff size={14} />}
            注音
          </button>
        </div>

        {/* 单手核心拇指区：上一句 / 跟读判分 / 下一句 */}
        <div style={{ display: 'grid', gridTemplateColumns: '0.82fr 1.65fr 0.82fr', gap: 9 }}>
          <button
            type="button"
            className="btn-glass"
            style={{ minHeight: 54 }}
            onClick={() => handleStep(-1)}
            aria-label="上一句"
          >
            <ChevronLeft size={20} />
            上句
          </button>

          <button
            type="button"
            className={`btn-sakura ${isListening ? 'mic-btn-listening' : ''}`}
            style={{ minHeight: 54, fontSize: 15 }}
            onClick={handleToggleMic}
          >
            {!recognitionSupported ? (
              <>
                <CheckCircle2 size={19} />
                听读打卡
              </>
            ) : isListening ? (
              <>
                <Square size={17} fill="#fff" />
                停止并判分
              </>
            ) : (
              <>
                <Mic size={19} />
                跟读判分
              </>
            )}
          </button>

          <button
            type="button"
            className="btn-glass"
            style={{ minHeight: 54 }}
            onClick={() => handleStep(1)}
            aria-label="下一句"
          >
            下句
            <ChevronRight size={20} />
          </button>
        </div>

        {/* 若浏览器不支持 SpeechRecognition，显示温和降级提示 */}
        {!recognitionSupported && (
          <p style={{ fontSize: 11, color: 'var(--text-dim)', textAlign: 'center', marginTop: -2 }}>
            当前环境暂不支持麦克风语音识别，已平滑切换为纯听读跟练模式
          </p>
        )}
      </div>
    </div>
  );
}
