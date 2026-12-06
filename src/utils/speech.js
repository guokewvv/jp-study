// iOS Safari 兼容的日语朗读 (SpeechSynthesis) + 跟读识别 (SpeechRecognition) + 轻量星光音效

let audioUnlocked = false;
let cachedJaVoice = null;
let preferredVoiceURI = '';
let activeUtterance = null;
let audioCtx = null;

const voiceListeners = new Set();

// 高音质日语声线关键词（命中 name 或 voiceURI 优先选用）
const HIGH_QUALITY_KEYWORDS = ['enhanced', 'premium', 'siri', '优化', '高品质'];
// 经典自然日语声线回退优先级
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

  // 第一梯队：高音质（Enhanced / Premium / Siri / 优化 / 高品质）
  if (isHighQualityJapaneseVoice(voice)) {
    score += 1000;
    if (haystack.includes('premium') || haystack.includes('高品质')) score += 60;
    else if (haystack.includes('enhanced') || haystack.includes('优化')) score += 50;
    else if (haystack.includes('siri')) score += 45;
  }

  // 第二梯队：按 Kyoko -> O-Ren -> Hattori 顺序加权
  const fallbackIdx = FALLBACK_VOICE_ORDER.findIndex((kw) => haystack.includes(kw));
  if (fallbackIdx !== -1) {
    score += (FALLBACK_VOICE_ORDER.length - fallbackIdx) * 100;
  }

  if (voice?.localService) {
    score += 10;
  }
  return score;
}

/**
 * 获取当前浏览器所有 lang 包含 ja 的日语声线（按音质推荐度排序）
 */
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

/**
 * 同步用户手动选择的声线 URI（空字符串表示「自动优选高音质声线」）
 */
export function setPreferredVoiceURI(uri = '') {
  preferredVoiceURI = typeof uri === 'string' ? uri : '';
  cachedJaVoice = null;
}

export function getPreferredVoiceURI() {
  return preferredVoiceURI;
}

/**
 * 优选高音质日语声线：
 * 1. 若用户手动指定声线，严格按 voice.voiceURI 精确匹配（避免同名普通版/优化版冲突）
 * 2. 自动优选包含 Enhanced / Premium / Siri / 优化 / 高品质 的日语声线
 * 3. 否则按 Kyoko -> O-Ren -> Hattori 顺序回退
 * 4. 最终兜底返回首个日语声线
 */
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

  // 1. 优先匹配高音质声线（已在 getJapaneseVoices 中按音质与 Kyoko/O-Ren/Hattori 排好序）
  const hqVoice = jaVoices.find((v) => isHighQualityJapaneseVoice(v));
  if (hqVoice) {
    cachedJaVoice = hqVoice;
    return hqVoice;
  }

  // 2. 按 Kyoko -> O-Ren -> Hattori 顺序回退
  for (const nameKey of FALLBACK_VOICE_ORDER) {
    const match = jaVoices.find((v) => getVoiceSearchText(v).includes(nameKey));
    if (match) {
      cachedJaVoice = match;
      return match;
    }
  }

  // 3. 兜底返回首个日语声线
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

/**
 * 订阅浏览器声线列表变化（支持 iOS Safari 延迟加载 voiceschanged）
 */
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
    // 兼容旧版 Safari 仅支持 onvoiceschanged
  }
  window.speechSynthesis.onvoiceschanged = notifyVoiceListeners;
  selectJapaneseVoice();
}

/**
 * 在用户首次点击交互中调用，解锁 iOS Safari 的语音合成与 WebAudio 引擎
 */
export function unlockSpeechAudio() {
  if (typeof window === 'undefined') return;

  // 1. 解锁 WebAudioContext
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  // 2. 解锁 iOS Safari speechSynthesis 并兜底刷新声线列表
  if (!audioUnlocked && 'speechSynthesis' in window) {
    try {
      const silent = new SpeechSynthesisUtterance(' ');
      const voice = selectJapaneseVoice();
      if (voice) {
        silent.voice = voice;
        silent.lang = voice.lang;
      } else {
        silent.lang = 'ja-JP';
      }
      silent.volume = 0;
      silent.rate = 1;
      window.speechSynthesis.speak(silent);
      audioUnlocked = true;
      notifyVoiceListeners();
    } catch {
      // 忽略静默解锁异常
    }
  } else if ('speechSynthesis' in window) {
    // 兜底触发一次 getVoices，避免 iOS Safari 首次为空后迟迟不更新
    selectJapaneseVoice();
  }
}

export function isSpeechSynthesisSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking() {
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
 * 朗读日语文本（每次点击朗读均会兜底重新获取最新声线列表，显式绑定 utterance.voice）
 * @param {string} text 日语文本（假名或含汉字）
 * @param {{ rate?: number, voiceURI?: string, onStart?: () => void, onEnd?: () => void, onError?: () => void }} options
 */
export function speakJapanese(text, options = {}) {
  const { rate = 1.0, voiceURI = null, onStart, onEnd, onError } = options;
  if (!text || !isSpeechSynthesisSupported()) {
    onError?.();
    return false;
  }

  try {
    const synth = window.speechSynthesis;
    // 播放前无条件清除阻塞队列，防止 iOS Safari 语音队列卡死或声线不切换
    synth.cancel();

    // 每次点击朗读都实时从 window.speechSynthesis.getVoices() 按 voiceURI 查找实例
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
    // iOS Safari 下保持 pitch = 1.0 可避免神经网络/Siri 声线失真或回退机械音
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    // 防止 iOS Safari 过早垃圾回收 utterance 导致事件丢失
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

    // 兜底定时器：防止部分 iOS 版本未触发 onend 导致 UI 卡在播放态
    const estimatedMs = Math.max(1800, text.length * (rate < 0.85 ? 420 : 280) + 1200);
    setTimeout(() => {
      if (!ended && activeUtterance === utterance && !synth.speaking) {
        finish();
      }
    }, estimatedMs);

    return true;
  } catch {
    onError?.();
    return false;
  }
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
 * @returns {{ stop: () => void, abort: () => void } | null}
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
