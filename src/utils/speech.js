// iOS Safari 兼容的日语朗读 (SpeechSynthesis) + 跟读识别 (SpeechRecognition) + 轻量星光音效

let audioUnlocked = false;
let cachedJaVoice = null;
let activeUtterance = null;
let audioCtx = null;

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

export function selectJapaneseVoice() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const jaVoices = voices.filter(
    (v) => v.lang && (v.lang.toLowerCase().startsWith('ja') || v.lang.toLowerCase().includes('jp'))
  );
  if (jaVoices.length === 0) return null;

  // 优先选择 iOS / macOS / Chrome 中音色最自然甜美的日语女声
  const preferredNames = [
    'kyoko',
    'o-ren',
    'google 日本語',
    'nanami',
    'haruka',
    'sayaka',
    'siri',
    'hattori',
  ];
  for (const name of preferredNames) {
    const match = jaVoices.find((v) => v.name.toLowerCase().includes(name));
    if (match) {
      cachedJaVoice = match;
      return match;
    }
  }

  cachedJaVoice = jaVoices.find((v) => v.localService) || jaVoices[0];
  return cachedJaVoice;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    selectJapaneseVoice();
  };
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

  // 2. 解锁 iOS Safari speechSynthesis
  if (!audioUnlocked && 'speechSynthesis' in window) {
    try {
      const silent = new SpeechSynthesisUtterance(' ');
      silent.lang = 'ja-JP';
      silent.volume = 0;
      silent.rate = 1;
      window.speechSynthesis.speak(silent);
      audioUnlocked = true;
      selectJapaneseVoice();
    } catch {
      // 忽略静默解锁异常
    }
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
 * 朗读日语文本
 * @param {string} text 日语文本（假名或含汉字）
 * @param {{ rate?: number, onStart?: () => void, onEnd?: () => void, onError?: () => void }} options
 */
export function speakJapanese(text, options = {}) {
  const { rate = 1.0, onStart, onEnd, onError } = options;
  if (!text || !isSpeechSynthesisSupported()) {
    onError?.();
    return false;
  }

  try {
    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) {
      synth.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ja-JP';
    utterance.rate = Math.max(0.5, Math.min(1.5, rate));
    utterance.pitch = 1.05;
    utterance.volume = 1.0;

    const voice = cachedJaVoice || selectJapaneseVoice();
    if (voice) {
      utterance.voice = voice;
    }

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
      // 清脆星光三连和弦 (C6 -> E6 -> G6)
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
      // 柔和提示低音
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
      // 轻盈翻卡声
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

  // 录音前停止朗读，避免麦克风录入系统声音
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
      // 若 iOS Safari 在用户停顿后直接触发 onend 而未标记 isFinal，则把最后的 interim 作为结果兜底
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
