import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Volume2,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  CheckCircle2,
  XCircle,
  Trophy,
  Zap,
  Layers,
  Headphones,
  Shuffle,
} from 'lucide-react';
import { KANA_ROWS, ALL_KANA } from '../data/kanaData';
import { playKanaAudio, playExampleAudio, playChime, unlockSpeechAudio } from '../utils/speech';
import { pickWeightedItems } from '../utils/storage';

const SCRIPT_MODES = [
  { id: 'hira', label: '平假名' },
  { id: 'kata', label: '片假名' },
  { id: 'mixed', label: '混合' },
];

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getDisplayKana(item, scriptMode, variantSeed = 0) {
  if (scriptMode === 'hira') return item.hira;
  if (scriptMode === 'kata') return item.kata;
  return variantSeed % 2 === 0 ? item.hira : item.kata;
}

/**
 * 构建一轮包含 3 种题型的闯关题目（结合错题加权抽样）
 * 题型：kana-to-romaji（看假名选读音）、audio-to-kana（听发音选假名）、pair-match（平片假名配对）
 */
function buildQuizQuestions(poolItems, mistakesMap, scriptMode) {
  const safePool = poolItems.length >= 3 ? poolItems : ALL_KANA;
  const distractorSource = safePool.length >= 4 ? safePool : ALL_KANA;
  const weighted = pickWeightedItems(safePool, mistakesMap, 'kana', 7);

  const questions = [];

  weighted.forEach((target, idx) => {
    // 交替安排看假名选读音 & 听发音选假名
    const qType = idx % 2 === 0 ? 'kana-to-romaji' : 'audio-to-kana';
    const otherCandidates = shuffleArray(
      distractorSource.filter((k) => k.id !== target.id)
    ).slice(0, 3);
    const options = shuffleArray([target, ...otherCandidates]);

    questions.push({
      id: `${qType}-${target.id}-${idx}`,
      type: qType,
      target,
      variantSeed: idx + Math.floor(Math.random() * 2),
      options,
    });
  });

  // 插入 2 轮平片假名配对关卡（每轮 3~4 组）
  const pairCount = Math.min(4, safePool.length);
  const pairItemsA = shuffleArray(safePool).slice(0, pairCount);

  questions.splice(2, 0, {
    id: `pair-1-${Date.now()}`,
    type: 'pair-match',
    pairs: pairItemsA,
    left: shuffleArray(pairItemsA),
    right: shuffleArray(pairItemsA),
  });

  // 确保配对题左右列是同一批假名的不同随机排列
  const p2 = shuffleArray(safePool).slice(0, pairCount);
  questions.push({
    id: `pair-2-${Date.now()}`,
    type: 'pair-match',
    pairs: p2,
    left: shuffleArray(p2),
    right: shuffleArray(p2),
  });

  return questions;
}

export default function KanaView({
  progress,
  initialMistakeDrill = false,
  onClearMistakeDrillFlag,
  onRecordKanaResult,
  onMarkRowCleared,
  onTriggerBurst,
}) {
  const [scriptMode, setScriptMode] = useState('hira'); // hira | kata | mixed
  const [viewMode, setViewMode] = useState('map'); // map | flashcard | quiz
  const [activeRow, setActiveRow] = useState(KANA_ROWS[0]);

  // 翻卡状态
  const [cardIdx, setCardIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  // 测验状态
  const [questions, setQuestions] = useState([]);
  const [qIdx, setQIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState(null);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizTotal, setQuizTotal] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const [quizTitle, setQuizTitle] = useState('');

  // 配对题专属状态
  const [selectedLeft, setSelectedLeft] = useState(null);
  const [matchedIds, setMatchedIds] = useState([]);
  const [wrongPair, setWrongPair] = useState(null);

  const kanaMistakes = useMemo(() => {
    return ALL_KANA.filter((k) => (progress.mistakes?.[`kana:${k.id}`] || 0) > 0);
  }, [progress.mistakes]);

  const startQuiz = useCallback(
    (items, title, rowObj = null) => {
      unlockSpeechAudio();
      const qs = buildQuizQuestions(items, progress.mistakes, scriptMode);
      setActiveRow(rowObj);
      setQuizTitle(title);
      setQuestions(qs);
      setQIdx(0);
      setSelectedOpt(null);
      setSelectedLeft(null);
      setMatchedIds([]);
      setWrongPair(null);
      setQuizCorrect(0);
      setQuizTotal(0);
      setQuizDone(false);
      setViewMode('quiz');
    },
    [progress.mistakes, scriptMode]
  );

  // 支持从主页一键进入假名错题加权特训
  useEffect(() => {
    if (initialMistakeDrill) {
      if (kanaMistakes.length > 0) {
        const pool =
          kanaMistakes.length >= 3
            ? kanaMistakes
            : [...kanaMistakes, ...ALL_KANA.filter((k) => !kanaMistakes.includes(k)).slice(0, 4)];
        startQuiz(pool, '错题加权特训', null);
      }
      onClearMistakeDrillFlag?.();
    }
  }, [initialMistakeDrill, kanaMistakes, startQuiz, onClearMistakeDrillFlag]);

  const currentQuestion = questions[qIdx];

  // 听发音选假名题自动播放语音
  useEffect(() => {
    if (viewMode === 'quiz' && !quizDone && currentQuestion?.type === 'audio-to-kana') {
      const timer = setTimeout(() => {
        playKanaAudio(currentQuestion.target.id, currentQuestion.target.hira, {
          rate: progress.settings.speechRate || 1.0,
        });
      }, 240);
      return () => clearTimeout(timer);
    }
  }, [viewMode, quizDone, qIdx, currentQuestion, progress.settings.speechRate]);

  const openFlashcards = (row) => {
    unlockSpeechAudio();
    setActiveRow(row);
    setCardIdx(0);
    setIsFlipped(false);
    setViewMode('flashcard');
  };

  const handleSpeakKana = (kanaItem, rateOverride) => {
    unlockSpeechAudio();
    playKanaAudio(kanaItem.id, kanaItem.hira, {
      rate: rateOverride ?? progress.settings.speechRate ?? 1.0,
    });
  };

  const handleSpeakExample = (kanaItem) => {
    unlockSpeechAudio();
    playExampleAudio(kanaItem.id, kanaItem.example.word, {
      rate: progress.settings.speechRate ?? 1.0,
    });
  };

  const advanceQuiz = (nextCorrectCount) => {
    if (qIdx + 1 >= questions.length) {
      setQuizDone(true);
      if (activeRow) {
        onMarkRowCleared(activeRow.id);
      }
      onTriggerBurst(`关卡完成！答对 ${nextCorrectCount} 题 ✨`);
    } else {
      setQIdx((i) => i + 1);
      setSelectedOpt(null);
      setSelectedLeft(null);
      setMatchedIds([]);
      setWrongPair(null);
    }
  };

  const handleSelectChoice = (opt) => {
    if (selectedOpt || !currentQuestion) return;
    unlockSpeechAudio();
    const isCorrect = opt.id === currentQuestion.target.id;
    setSelectedOpt(opt.id);
    setQuizTotal((t) => t + 1);

    if (isCorrect) {
      const nextCorrect = quizCorrect + 1;
      setQuizCorrect(nextCorrect);
      playChime('correct', progress.settings.soundEffects);
      onRecordKanaResult(currentQuestion.target.id, true);
      onTriggerBurst(`+12 XP · ${currentQuestion.target.hira} (${currentQuestion.target.romaji})`);
      playKanaAudio(currentQuestion.target.id, currentQuestion.target.hira, { rate: 1.0 });
      setTimeout(() => advanceQuiz(nextCorrect), 760);
    } else {
      playChime('wrong', progress.settings.soundEffects);
      onRecordKanaResult(currentQuestion.target.id, false);
    }
  };

  const handlePairPickRight = (rightItem) => {
    if (!selectedLeft || matchedIds.includes(rightItem.id)) return;
    unlockSpeechAudio();

    if (selectedLeft.id === rightItem.id) {
      const nextMatched = [...matchedIds, rightItem.id];
      setMatchedIds(nextMatched);
      setSelectedLeft(null);
      setWrongPair(null);
      playChime('correct', progress.settings.soundEffects);
      playKanaAudio(rightItem.id, rightItem.hira, { rate: 1.0 });
      onRecordKanaResult(rightItem.id, true);

      if (nextMatched.length === currentQuestion.pairs.length) {
        const nextCorrect = quizCorrect + 1;
        setQuizCorrect(nextCorrect);
        setQuizTotal((t) => t + 1);
        onTriggerBurst('全组配对完美通关 ✨ +20 XP');
        setTimeout(() => advanceQuiz(nextCorrect), 750);
      }
    } else {
      setWrongPair({ leftId: selectedLeft.id, rightId: rightItem.id });
      playChime('wrong', progress.settings.soundEffects);
      onRecordKanaResult(selectedLeft.id, false);
      setTimeout(() => {
        setWrongPair(null);
        setSelectedLeft(null);
      }, 480);
    }
  };

  // ==================== 视图 1：十行关卡地图 ====================
  if (viewMode === 'map') {
    const masteredTotal = ALL_KANA.filter((k) => (progress.kanaMastery[k.id] || 0) >= 2).length;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h2 style={{ fontSize: 19, fontWeight: 800 }}>五十音清音闯关</h2>
            <p style={{ fontSize: 12, color: 'var(--text-sub)', marginTop: 2 }}>
              共 10 行 46 音 · 已点亮星光 {masteredTotal}/46
            </p>
          </div>
          {kanaMistakes.length > 0 && (
            <button
              type="button"
              className="pill-badge"
              style={{
                borderColor: 'rgba(251, 113, 133, 0.45)',
                color: '#fda4af',
                background: 'rgba(251, 113, 133, 0.14)',
              }}
              onClick={() => {
                const pool =
                  kanaMistakes.length >= 3
                    ? kanaMistakes
                    : [...kanaMistakes, ...ALL_KANA.filter((k) => !kanaMistakes.includes(k)).slice(0, 4)];
                startQuiz(pool, '错题加权特训', null);
              }}
            >
              <Zap size={13} />
              错题特训 ({kanaMistakes.length})
            </button>
          )}
        </header>

        {/* 平假名 / 片假名 / 混合 切换条 */}
        <div
          className="glass-card"
          style={{
            padding: 5,
            borderRadius: 16,
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 5,
          }}
        >
          {SCRIPT_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setScriptMode(m.id)}
              style={{
                height: 38,
                borderRadius: 12,
                fontSize: 13,
                fontWeight: 700,
                color: scriptMode === m.id ? '#061024' : 'var(--text-sub)',
                background:
                  scriptMode === m.id
                    ? 'linear-gradient(135deg, #7ce8ff, #b794f6)'
                    : 'transparent',
              }}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* 10 行闯关列表 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          {KANA_ROWS.map((row) => {
            const rowMastered = row.items.filter(
              (item) => (progress.kanaMastery[item.id] || 0) >= 2
            ).length;
            const pct = Math.round((rowMastered / row.items.length) * 100);
            const cleared = progress.clearedRows.includes(row.id);

            return (
              <div key={row.id} className="glass-card" style={{ padding: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="pill-badge cyan" style={{ fontSize: 10.5, padding: '2px 8px' }}>
                      {row.badge}
                    </span>
                    <strong style={{ fontSize: 16 }}>{row.name}</strong>
                    {cleared && <CheckCircle2 size={16} color="#4ade80" />}
                  </div>
                  <span style={{ fontSize: 11.5, color: 'var(--text-dim)' }}>{row.subtitle}</span>
                </div>

                {/* 本行假名预览（点单个假名可直接发音） */}
                <div style={{ display: 'flex', gap: 7, marginTop: 11, marginBottom: 11 }}>
                  {row.items.map((item, i) => {
                    const stars = progress.kanaMastery[item.id] || 0;
                    const hasMistake = (progress.mistakes?.[`kana:${item.id}`] || 0) > 0;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSpeakKana(item)}
                        style={{
                          flex: 1,
                          padding: '8px 4px',
                          borderRadius: 13,
                          background:
                            stars >= 2
                              ? 'rgba(124, 232, 255, 0.12)'
                              : 'rgba(8, 14, 34, 0.65)',
                          border: `1px solid ${
                            hasMistake
                              ? 'rgba(251, 113, 133, 0.5)'
                              : stars >= 2
                              ? 'rgba(124, 232, 255, 0.35)'
                              : 'rgba(148, 197, 255, 0.16)'
                          }`,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 1,
                        }}
                      >
                        <span style={{ fontSize: 19, fontWeight: 800, lineHeight: 1.2 }}>
                          {scriptMode === 'hira'
                            ? item.hira
                            : scriptMode === 'kata'
                            ? item.kata
                            : `${item.hira}`}
                        </span>
                        <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>
                          {scriptMode === 'mixed' ? item.kata : item.romaji}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="progress-track" style={{ height: 5, marginBottom: 11 }}>
                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button
                    type="button"
                    className="btn-glass"
                    style={{ minHeight: 42, fontSize: 13 }}
                    onClick={() => openFlashcards(row)}
                  >
                    <Layers size={15} />
                    翻卡记忆
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ minHeight: 42, fontSize: 13 }}
                    onClick={() => startQuiz(row.items, `${row.name} 闯关测验`, row)}
                  >
                    <Sparkles size={15} />
                    本行闯关
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* 全 46 音总复习入口 */}
        <button
          type="button"
          className="btn-sakura"
          style={{ width: '100%', marginTop: 4 }}
          onClick={() => startQuiz(ALL_KANA, '全 46 音综合挑战', null)}
        >
          <Shuffle size={18} />
          全 46 清音混合大闯关（含错题加权）
        </button>
      </div>
    );
  }

  // ==================== 视图 2：3D 丝滑翻卡记忆 ====================
  if (viewMode === 'flashcard') {
    const items = activeRow.items;
    const item = items[cardIdx];

    const goCard = (delta) => {
      const next = (cardIdx + delta + items.length) % items.length;
      setCardIdx(next);
      setIsFlipped(false);
    };

    const handleFlip = () => {
      unlockSpeechAudio();
      playChime('flip', progress.settings.soundEffects);
      setIsFlipped((f) => !f);
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 14 }}>
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button
            type="button"
            className="btn-glass"
            style={{ minHeight: 38, padding: '0 12px', fontSize: 13 }}
            onClick={() => setViewMode('map')}
          >
            <ChevronLeft size={16} />
            关卡
          </button>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 15, fontWeight: 800 }}>{activeRow.name} · 卡片记忆</div>
            <div style={{ fontSize: 11.5, color: 'var(--text-dim)' }}>
              第 {cardIdx + 1} / {items.length} 音 · 点击卡片翻转口诀
            </div>
          </div>
          <span className="pill-badge cyan">
            {scriptMode === 'hira' ? '平' : scriptMode === 'kata' ? '片' : '混'}
          </span>
        </header>

        {/* 3D 翻转假名大卡 */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div className="flip-scene" onClick={handleFlip}>
            <div className={`flip-card-inner ${isFlipped ? 'is-flipped' : ''}`}>
              {/* 正面 */}
              <div className="flip-face">
                <span className="pill-badge cyan" style={{ position: 'absolute', top: 16, left: 16 }}>
                  {activeRow.name}
                </span>
                <span
                  style={{
                    position: 'absolute',
                    top: 18,
                    right: 18,
                    fontSize: 11.5,
                    color: 'var(--text-dim)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <RotateCw size={13} /> 轻触翻面
                </span>

                <div
                  style={{
                    fontSize: scriptMode === 'mixed' ? 76 : 104,
                    fontWeight: 800,
                    lineHeight: 1.1,
                    background: 'linear-gradient(180deg, #ffffff 10%, #7ce8ff 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    filter: 'drop-shadow(0 6px 20px rgba(124,232,255,0.28))',
                  }}
                >
                  {scriptMode === 'hira'
                    ? item.hira
                    : scriptMode === 'kata'
                    ? item.kata
                    : `${item.hira} / ${item.kata}`}
                </div>

                <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--gold)', marginTop: 10 }}>
                  {item.romaji}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-sub)', marginTop: 8 }}>
                  对应{scriptMode === 'kata' ? '平假名' : '片假名'}：
                  <strong style={{ color: '#fff', fontSize: 15 }}>
                    {scriptMode === 'kata' ? item.hira : item.kata}
                  </strong>
                </div>
              </div>

              {/* 背面：联想记忆口诀 + 例词 */}
              <div className="flip-face flip-face-back">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                    <span style={{ fontSize: 34, fontWeight: 800, color: 'var(--cyan)' }}>
                      {item.hira}
                    </span>
                    <span style={{ fontSize: 28, fontWeight: 800, color: 'var(--sakura)' }}>
                      {item.kata}
                    </span>
                    <span style={{ fontSize: 18, fontWeight: 800, color: 'var(--gold)' }}>
                      [{item.romaji}]
                    </span>
                  </div>
                  <span className="pill-badge sakura">联想口诀</span>
                </div>

                <div
                  style={{
                    padding: 14,
                    borderRadius: 16,
                    background: 'rgba(8, 14, 34, 0.72)',
                    border: '1px solid rgba(255, 142, 199, 0.25)',
                    fontSize: 14,
                    lineHeight: 1.65,
                    color: '#f5f7ff',
                  }}
                >
                  {item.mnemonic}
                </div>

                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSpeakExample(item);
                  }}
                  style={{
                    padding: '10px 14px',
                    borderRadius: 14,
                    background: 'rgba(124, 232, 255, 0.12)',
                    border: '1px solid rgba(124, 232, 255, 0.28)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--cyan)' }}>关联词例（点击发音）</div>
                    <div style={{ fontSize: 15, fontWeight: 800, marginTop: 2 }}>
                      {item.example.word}{' '}
                      <span style={{ fontWeight: 500, color: 'var(--text-sub)', fontSize: 13 }}>
                        — {item.example.meaning}
                      </span>
                    </div>
                  </div>
                  <Volume2 size={18} color="#7ce8ff" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 下半屏单手操作区 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => handleSpeakKana(item)}
            >
              <Volume2 size={18} />
              听发音
            </button>
            <button type="button" className="btn-glass" onClick={handleFlip}>
              <RotateCw size={17} />
              {isFlipped ? '看假名' : '看口诀'}
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr 1fr', gap: 8 }}>
            <button type="button" className="btn-glass" onClick={() => goCard(-1)}>
              <ChevronLeft size={17} />
              上一个
            </button>
            <button
              type="button"
              className="btn-sakura"
              style={{ minHeight: 46, fontSize: 13.5 }}
              onClick={() => startQuiz(activeRow.items, `${activeRow.name} 闯关测验`, activeRow)}
            >
              直接闯关
            </button>
            <button type="button" className="btn-glass" onClick={() => goCard(1)}>
              下一个
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== 视图 3：闯关测验（三题型 + 错题加权） ====================
  if (quizDone) {
    const accuracy = quizTotal > 0 ? Math.round((quizCorrect / quizTotal) * 100) : 100;
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '78%',
          gap: 16,
          textAlign: 'center',
        }}
      >
        <div
          className="glass-card glass-card-glow"
          style={{ width: '100%', padding: '28px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}
        >
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: '50%',
              background: 'linear-gradient(135deg, rgba(255,214,107,0.28), rgba(255,142,199,0.28))',
              border: '1.5px solid rgba(255,214,107,0.6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--gold)',
            }}
          >
            <Trophy size={34} />
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>星光闯关完成！</h2>
          <p style={{ fontSize: 13.5, color: 'var(--text-sub)' }}>{quizTitle}</p>

          <div
            style={{
              width: '100%',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 10,
              marginTop: 8,
            }}
          >
            <div
              style={{
                padding: 12,
                borderRadius: 16,
                background: 'rgba(8, 15, 38, 0.72)',
                border: '1px solid rgba(124, 232, 255, 0.25)',
              }}
            >
              <div style={{ fontSize: 11.5, color: 'var(--text-dim)' }}>正确率</div>
              <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--cyan)', marginTop: 2 }}>
                {accuracy}%
              </div>
            </div>
            <div
              style={{
                padding: 12,
                borderRadius: 16,
                background: 'rgba(8, 15, 38, 0.72)',
                border: '1px solid rgba(255, 142, 199, 0.25)',
              }}
            >
              <div style={{ fontSize: 11.5, color: 'var(--text-dim)' }}>星野ソラ好感</div>
              <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--sakura)', marginTop: 2 }}>
                +{quizCorrect * 3} ♥
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%', marginTop: 10 }}>
            <button
              type="button"
              className="btn-primary"
              style={{ width: '100%' }}
              onClick={() =>
                startQuiz(activeRow ? activeRow.items : ALL_KANA, quizTitle, activeRow)
              }
            >
              再来一轮巩固
            </button>
            <button
              type="button"
              className="btn-glass"
              style={{ width: '100%' }}
              onClick={() => setViewMode('map')}
            >
              返回五十音关卡
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentQuestion) return null;

  const progressPct = Math.round(((qIdx + 1) / questions.length) * 100);
  const qTypeLabel =
    currentQuestion.type === 'kana-to-romaji'
      ? '看假名选读音'
      : currentQuestion.type === 'audio-to-kana'
      ? '听发音选假名'
      : '平片假名配对';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 14 }}>
      {/* 顶部进度 */}
      <header style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          type="button"
          className="btn-glass"
          style={{ minHeight: 36, padding: '0 10px', fontSize: 12.5 }}
          onClick={() => setViewMode('map')}
        >
          <ChevronLeft size={16} />
          退出
        </button>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 4 }}>
            <span style={{ color: 'var(--cyan)', fontWeight: 700 }}>{qTypeLabel}</span>
            <span style={{ color: 'var(--text-dim)' }}>
              {qIdx + 1} / {questions.length}
            </span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </header>

      {/* 上半区题目展示 */}
      {currentQuestion.type === 'pair-match' ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
          <div className="glass-card" style={{ padding: '14px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--cyan)' }}>
              ✨ 平假名 ↔ 片假名 星空配对
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-sub)', marginTop: 4 }}>
              先轻点左侧平假名，再点右侧对应的片假名 ({matchedIds.length}/{currentQuestion.pairs.length})
            </p>
          </div>

          {/* 拇指友好的两列配对区 */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 'auto' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ textAlign: 'center', fontSize: 11.5, color: 'var(--text-dim)' }}>
                平假名
              </div>
              {currentQuestion.left.map((item) => {
                const isMatched = matchedIds.includes(item.id);
                const isSelected = selectedLeft?.id === item.id;
                const isWrong = wrongPair?.leftId === item.id;
                return (
                  <button
                    key={`l-${item.id}`}
                    type="button"
                    disabled={isMatched}
                    className={`choice-btn ${isMatched ? 'matched' : ''} ${
                      isSelected ? 'selected' : ''
                    } ${isWrong ? 'wrong' : ''}`}
                    style={{ fontSize: 28 }}
                    onClick={() => {
                      unlockSpeechAudio();
                      setSelectedLeft(item);
                      playKanaAudio(item.id, item.hira, { rate: 1.0 });
                    }}
                  >
                    {item.hira}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ textAlign: 'center', fontSize: 11.5, color: 'var(--text-dim)' }}>
                片假名
              </div>
              {currentQuestion.right.map((item) => {
                const isMatched = matchedIds.includes(item.id);
                const isWrong = wrongPair?.rightId === item.id;
                return (
                  <button
                    key={`r-${item.id}`}
                    type="button"
                    disabled={isMatched || !selectedLeft}
                    className={`choice-btn ${isMatched ? 'matched' : ''} ${
                      isWrong ? 'wrong' : ''
                    }`}
                    style={{ fontSize: 28 }}
                    onClick={() => handlePairPickRight(item)}
                  >
                    {item.kata}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
          {/* 题面卡片 */}
          <div
            className="glass-card glass-card-glow"
            style={{
              flex: 1,
              minHeight: 190,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 20,
              gap: 10,
            }}
          >
            {currentQuestion.type === 'kana-to-romaji' ? (
              <>
                <span style={{ fontSize: 12, color: 'var(--text-sub)' }}>
                  这个假名对应的读音是？
                </span>
                <div
                  style={{
                    fontSize: 92,
                    fontWeight: 800,
                    lineHeight: 1.1,
                    background: 'linear-gradient(180deg, #ffffff 10%, #7ce8ff 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  {getDisplayKana(
                    currentQuestion.target,
                    scriptMode,
                    currentQuestion.variantSeed
                  )}
                </div>
                <button
                  type="button"
                  className="pill-badge cyan"
                  onClick={() => handleSpeakKana(currentQuestion.target)}
                >
                  <Volume2 size={14} /> 听发音提示
                </button>
              </>
            ) : (
              <>
                <span style={{ fontSize: 12.5, color: 'var(--text-sub)' }}>
                  仔细聆听发音，选出正确的假名
                </span>
                <button
                  type="button"
                  onClick={() => handleSpeakKana(currentQuestion.target, 1.0)}
                  style={{
                    width: 96,
                    height: 96,
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #7ce8ff 0%, #818cf8 60%, #ff8ec7 100%)',
                    color: '#071028',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 0 34px rgba(124, 232, 255, 0.42)',
                    marginTop: 4,
                  }}
                >
                  <Headphones size={42} />
                </button>
                <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                  <button
                    type="button"
                    className="pill-badge cyan"
                    onClick={() => handleSpeakKana(currentQuestion.target, 1.0)}
                  >
                    1.0x 重播
                  </button>
                  <button
                    type="button"
                    className="pill-badge"
                    onClick={() => handleSpeakKana(currentQuestion.target, 0.75)}
                  >
                    0.75x 慢速
                  </button>
                </div>
              </>
            )}
          </div>

          {/* 若答错：即时展示口诀与继续按钮 */}
          {selectedOpt && selectedOpt !== currentQuestion.target.id && (
            <div
              className="glass-card"
              style={{
                padding: '11px 14px',
                borderColor: 'rgba(251, 113, 133, 0.45)',
                background: 'rgba(42, 16, 36, 0.72)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: '#fda4af' }}>
                <XCircle size={15} />
                正确答案：{currentQuestion.target.hira} / {currentQuestion.target.kata} [{currentQuestion.target.romaji}]
              </div>
              <p style={{ fontSize: 12, color: 'var(--text-sub)', marginTop: 4, lineHeight: 1.5 }}>
                记忆口诀：{currentQuestion.target.mnemonic}
              </p>
              <button
                type="button"
                className="btn-primary"
                style={{ width: '100%', minHeight: 42, marginTop: 10, fontSize: 13.5 }}
                onClick={() => advanceQuiz(quizCorrect)}
              >
                记住了，下一题 →
              </button>
            </div>
          )}

          {/* 下半屏 2x2 大拇指选项区 */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 11 }}>
            {currentQuestion.options.map((opt, idx) => {
              const isSelected = selectedOpt === opt.id;
              const isTarget = opt.id === currentQuestion.target.id;
              let stateClass = '';
              if (selectedOpt) {
                if (isTarget) stateClass = 'correct';
                else if (isSelected) stateClass = 'wrong';
              }
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={Boolean(selectedOpt)}
                  className={`choice-btn ${stateClass}`}
                  onClick={() => handleSelectChoice(opt)}
                >
                  <span style={{ fontSize: currentQuestion.type === 'kana-to-romaji' ? 24 : 32 }}>
                    {currentQuestion.type === 'kana-to-romaji'
                      ? opt.romaji
                      : getDisplayKana(opt, scriptMode, currentQuestion.variantSeed + idx)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
