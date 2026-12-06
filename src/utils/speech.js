// 静态高音质 MP3 音频引擎 (Edge-TTS ja-JP-NanamiNeural)
// + 失败自动降级回退 iOS Safari SpeechSynthesis
// + 跟读识别 (SpeechRecognition) + 轻量星光音效

let audioUnlocked = false;
let cachedJaVoice = null;
let preferredVoiceURI = '';
let activeUtterance = null;
let activeAudio = null;
let activePlayToken = 0;
let audioCtx = null;

const voiceListeners = new Set();

// 高音质日语声线关键词（仅 MP3 加载失败降级时使用）
const HIGH_QUALITY_KEYWORDS = ['enhanced', 'premium', 'siri', '优化', '高品质'];
const FALLBACK_VOICE_ORDER = ['kyoko', 'o-ren', 'hattori'];

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) {
      try {
        audioCtx = new Ctx();
      } catch {
        audioCtx = null;
      }
    }
  }
  return audioCtx;
}

/**
 * 使用 import.meta.env.BASE_URL 拼接静态音频路径，兼容 GitHub Pages /jp-study/ 子路径
 */
export function buildAudioUrl(relativePath = '') {
  const rawBase =
    (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) ||
    './';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const cleanRel = String(relativePath).replace(/^\/+/, '');
  return `${base}${cleanRel}`;
}

function getVoiceSearchText(voice) {
  return `${voice?.name || ''} ${voice?.voiceURI || ''}`.toLowerCase();
}

export function isHighQualityJapaneseVoice(voice) {
  const haystack = getVoiceSearchText(voice);
  return HIGH_QUALITY_KEYWORDS.some((kw) => haystack.includes(kw));
}

function getVoicePriorityScore(voice) {
  const haystack = getVoiceSearchText(voice);
  let score = 0;

  if (isHighQualityJapaneseVoice(voice)) {
    score += 1000;
    if (haystack.includes('premium') || haystack.includes('高品质')) score += 60;
    else if (haystack.includes('enhanced') || haystack.includes('优化')) score += 50;
    else if (haystack.includes('siri')) score += 45;
  }

  const fallbackIdx = FALLBACK_VOICE_ORDER.findIndex((kw) => haystack.includes(kw));
  if (fallbackIdx !== -1) {
    score += (FALLBACK_VOICE_ORDER.length - fallbackIdx) * 100;
  }

  if (voice?.localService) {
    score += 10;
  }
  return score;
}

export function getJapaneseVoices(voiceListOverride = null) {
  let rawVoices = voiceListOverride;
  if (!rawVoices) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
    try {
      rawVoices = window.speechSynthesis.getVoices() || [];
    } catch {
      rawVoices = [];
    }
  }

  const jaVoices = rawVoices.filter(
    (v) => v && typeof v.lang === 'string' && v.lang.toLowerCase().includes('ja')
  );

  return [...jaVoices].sort((a, b) => getVoicePriorityScore(b) - getVoicePriorityScore(a));
}

export function setPreferredVoiceURI(uri = '') {
  preferredVoiceURI = typeof uri === 'string' ? uri : '';
  cachedJaVoice = null;
}

export function getPreferredVoiceURI() {
  return preferredVoiceURI;
}

export function selectJapaneseVoice(overrideVoiceURI = null, voiceListOverride = null) {
  const jaVoices = getJapaneseVoices(voiceListOverride);
  if (jaVoices.length === 0) {
    cachedJaVoice = null;
    return null;
  }

  const targetURI = overrideVoiceURI !== null ? overrideVoiceURI : preferredVoiceURI;
  if (targetURI) {
    const manual = jaVoices.find((v) => v.voiceURI === targetURI);
    if (manual) {
      cachedJaVoice = manual;
      return manual;
    }
  }

  const hqVoice = jaVoices.find((v) => isHighQualityJapaneseVoice(v));
  if (hqVoice) {
    cachedJaVoice = hqVoice;
    return hqVoice;
  }

  for (const nameKey of FALLBACK_VOICE_ORDER) {
    const match = jaVoices.find((v) => getVoiceSearchText(v).includes(nameKey));
    if (match) {
      cachedJaVoice = match;
      return match;
    }
  }

  cachedJaVoice = jaVoices[0];
  return cachedJaVoice;
}

function notifyVoiceListeners() {
  const voices = getJapaneseVoices();
  selectJapaneseVoice();
  voiceListeners.forEach((cb) => {
    try {
      cb(voices);
    } catch {
      // ignore
    }
  });
}

export function subscribeVoicesChanged(callback) {
  if (typeof callback !== 'function') return () => {};
  voiceListeners.add(callback);
  return () => {
    voiceListeners.delete(callback);
  };
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    window.speechSynthesis.addEventListener?.('voiceschanged', notifyVoiceListeners);
  } catch {
    // ignore
  }
  window.speechSynthesis.onvoiceschanged = notifyVoiceListeners;
  selectJapaneseVoice();
}

/**
 * 首次用户交互解锁 iOS Safari WebAudio 引擎
 */
export function unlockSpeechAudio() {
  if (typeof window === 'undefined') return;
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  audioUnlocked = true;
}

export function isSpeechSynthesisSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/**
 * 停止当前正在播放的 MP3 Audio 实例及任何 SpeechSynthesis 队列，防止连续点击重叠
 */
export function stopSpeaking() {
  activePlayToken += 1;

  if (activeAudio) {
    try {
      activeAudio.onplaying = null;
      activeAudio.onloadedmetadata = null;
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudio = null;
  }

  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  activeUtterance = null;
}

/**
 * 兜底：使用浏览器原生 SpeechSynthesis 朗读日语（仅在静态 MP3 不可用或加载失败时触发）
 */
export function speakJapanese(text, options = {}) {
  const { rate = 1.0, voiceURI = null, onStart, onEnd, onError, _keepToken = false } = options;
  if (!text || !isSpeechSynthesisSupported()) {
    onError?.();
    onEnd?.();
    return false;
  }

  if (!_keepToken) {
    stopSpeaking();
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const liveVoices = synth.getVoices() || [];
    const requestedURI = voiceURI !== null ? voiceURI : preferredVoiceURI;
    let targetVoice = null;

    if (requestedURI) {
      targetVoice = liveVoices.find((v) => v.voiceURI === requestedURI) || null;
    }
    if (!targetVoice) {
      targetVoice = selectJapaneseVoice(requestedURI, liveVoices) || cachedJaVoice;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    if (targetVoice) {
      utterance.voice = targetVoice;
      utterance.lang = targetVoice.lang;
    } else {
      utterance.lang = 'ja-JP';
    }
    utterance.rate = Math.max(0.5, Math.min(1.5, rate));
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    activeUtterance = utterance;

    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      if (activeUtterance === utterance) activeUtterance = null;
      onEnd?.();
    };

    utterance.onstart = () => {
      audioUnlocked = true;
      onStart?.();
    };
    utterance.onend = finish;
    utterance.onerror = () => {
      if (activeUtterance === utterance) activeUtterance = null;
      onError?.();
      finish();
    };

    synth.speak(utterance);

    const estimatedMs = Math.max(1800, text.length * (rate < 0.85 ? 420 : 280) + 1200);
    setTimeout(() => {
      if (!ended && activeUtterance === utterance && !synth.speaking) {
        finish();
      }
    }, estimatedMs);

    return true;
  } catch {
    onError?.();
    onEnd?.();
    return false;
  }
}

/**
 * 统一日语音频播放入口：
 * 1. 优先使用 HTML5 Audio 播放本地静态 NanamiNeural MP3（支持 1.0x / 0.75x 变速不变调）
 * 2. 每次播放前自动停止并重置上一条 Audio 实例，杜绝声音重叠
 * 3. 若 MP3 加载或播放失败，自动无缝降级至 speechSynthesis 兜底
 */
export function playJapaneseAudio({
  audioPath,
  fallbackText = '',
  rate = 1.0,
  voiceURI = null,
  onStart,
  onEnd,
  onError,
} = {}) {
  stopSpeaking();
  const token = activePlayToken;
  const safeRate = Math.max(0.5, Math.min(1.5, Number(rate) || 1.0));

  const fallbackToTTS = () => {
    if (token !== activePlayToken) return;
    if (activeAudio) {
      try {
        activeAudio.onplaying = null;
        activeAudio.onloadedmetadata = null;
        activeAudio.onended = null;
        activeAudio.onerror = null;
        activeAudio.pause();
      } catch {
        // ignore
      }
      activeAudio = null;
    }
    if (fallbackText) {
      speakJapanese(fallbackText, {
        rate: safeRate,
        voiceURI,
        onStart,
        onEnd,
        onError,
        _keepToken: true,
      });
    } else {
      onError?.();
      onEnd?.();
    }
  };

  if (!audioPath || typeof Audio === 'undefined') {
    fallbackToTTS();
    return false;
  }

  try {
    const url = buildAudioUrl(audioPath);
    const audio = new Audio(url);
    audio.preload = 'auto';

    const applyRate = () => {
      try {
        audio.defaultPlaybackRate = safeRate;
        audio.playbackRate = safeRate;
        if ('preservesPitch' in audio) audio.preservesPitch = true;
        if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = true;
      } catch {
        // ignore
      }
    };

    applyRate();
    activeAudio = audio;

    let started = false;
    let finished = false;
    let fellBack = false;

    const cleanup = () => {
      if (activeAudio === audio) {
        activeAudio = null;
      }
      audio.onplaying = null;
      audio.onloadedmetadata = null;
      audio.onended = null;
      audio.onerror = null;
    };

    audio.onloadedmetadata = () => {
      if (token !== activePlayToken) return;
      applyRate();
    };

    audio.onplaying = () => {
      if (token !== activePlayToken) return;
      applyRate();
      if (!started) {
        started = true;
        onStart?.();
      }
    };

    audio.onended = () => {
      if (token !== activePlayToken || finished) return;
      finished = true;
      cleanup();
      onEnd?.();
    };

    audio.onerror = () => {
      if (token !== activePlayToken || fellBack || finished) return;
      fellBack = true;
      cleanup();
      fallbackToTTS();
    };

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise.catch((err) => {
        if (token !== activePlayToken || fellBack || finished) return;
        // 用户快速切歌导致的 AbortError 不需要降级报错
        if (err && err.name === 'AbortError') return;
        fellBack = true;
        cleanup();
        fallbackToTTS();
      });
    }

    return true;
  } catch {
    fallbackToTTS();
    return false;
  }
}

export function playKanaAudio(kanaId, fallbackText, options = {}) {
  return playJapaneseAudio({
    ...options,
    audioPath: `audio/kana/${kanaId}.mp3`,
    fallbackText,
  });
}

export function playExampleAudio(kanaId, fallbackText, options = {}) {
  return playJapaneseAudio({
    ...options,
    audioPath: `audio/examples/${kanaId}.mp3`,
    fallbackText,
  });
}

export function playPhraseAudio(phraseId, fallbackText, options = {}) {
  return playJapaneseAudio({
    ...options,
    audioPath: `audio/phrases/${phraseId}.mp3`,
    fallbackText,
  });
}

export function playGreetingAudio(greetingId, fallbackText, options = {}) {
  return playJapaneseAudio({
    ...options,
    audioPath: `audio/greetings/${greetingId}.mp3`,
    fallbackText,
  });
}

/**
 * 轻快二次元星光音效（使用 Web Audio API 合成，零外链延迟、支持离线）
 */
export function playChime(type = 'correct', enabled = true) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;

    if (type === 'correct') {
      [1046.5, 1318.5, 1567.98].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.065);
        gain.gain.setValueAtTime(0.001, now + idx * 0.065);
        gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.065 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.065);
        osc.stop(now + idx * 0.065 + 0.25);
      });
    } else if (type === 'wrong') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.18);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    } else if (type === 'flip') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.07);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    }
  } catch {
    // 忽略音效异常
  }
}

/**
 * 检测浏览器是否支持 Web Speech Recognition（跟读判分）
 */
export function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function isRecognitionSupported() {
  return Boolean(getSpeechRecognitionCtor());
}

/**
 * 启动一次日语跟读识别
 */
export function startJapaneseRecognition({ onStart, onInterim, onResult, onError, onEnd } = {}) {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    onError?.('unsupported');
    return null;
  }

  stopSpeaking();

  try {
    const recognition = new Ctor();
    recognition.lang = 'ja-JP';
    recognition.interimResults = true;
    recognition.maxAlternatives = 5;
    recognition.continuous = false;

    let hasFinalResult = false;
    let lastInterim = '';

    recognition.onstart = () => {
      onStart?.();
    };

    recognition.onresult = (event) => {
      let interimText = '';
      const finalAlternatives = [];

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          hasFinalResult = true;
          for (let j = 0; j < res.length; j++) {
            if (res[j]?.transcript) {
              finalAlternatives.push(res[j].transcript.trim());
            }
          }
        } else if (res[0]?.transcript) {
          interimText += res[0].transcript;
        }
      }

      if (interimText) {
        lastInterim = interimText.trim();
        onInterim?.(lastInterim);
      }

      if (finalAlternatives.length > 0) {
        onResult?.(finalAlternatives);
      }
    };

    recognition.onerror = (event) => {
      const code = event?.error || 'unknown';
      onError?.(code);
    };

    recognition.onend = () => {
      if (!hasFinalResult && lastInterim) {
        onResult?.([lastInterim]);
      }
      onEnd?.();
    };

    recognition.start();

    return {
      stop: () => {
        try {
          recognition.stop();
        } catch {
          // ignore
        }
      },
      abort: () => {
        try {
          recognition.abort();
        } catch {
          // ignore
        }
      },
    };
  } catch {
    onError?.('start-failed');
    return null;
  }
}
