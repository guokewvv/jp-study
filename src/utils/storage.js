// 本地进度持久化、连胜天数计算、错题加权引擎 & Base64 存档导入/导出

const STORAGE_KEY = 'hoshigo_jp_save_v1';
const SAVE_PREFIX = 'HOSHIGO1:';

export function getLocalDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayStr() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateStr(d);
}

export function createDefaultState() {
  return {
    version: 1,
    streak: {
      count: 0,
      best: 0,
      lastDate: null,
    },
    xp: 0,
    affinity: 10, // 初始好感度
    kanaMastery: {}, // { [kanaId]: 0..3 }
    clearedRows: [], // ['a', 'ka', ...]
    phraseProgress: {}, // { [phraseId]: { count, bestScore, mastered } }
    favorites: [], // ['p01', ...]
    mistakes: {}, // { 'kana:shi': 2, 'phrase:p15': 1 }
    settings: {
      speechRate: 1.0,
      soundEffects: true,
      showRomaji: true,
      showKanaReading: true,
      voiceURI: '',
    },
    updatedAt: Date.now(),
  };
}

export function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    return mergeWithDefault(parsed);
  } catch {
    return createDefaultState();
  }
}

export function saveProgress(state) {
  try {
    const next = { ...state, updatedAt: Date.now() };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // 忽略无痕模式配额异常
  }
}

export function mergeWithDefault(raw) {
  const def = createDefaultState();
  if (!raw || typeof raw !== 'object') return def;
  return {
    ...def,
    ...raw,
    streak: { ...def.streak, ...(raw.streak || {}) },
    kanaMastery: { ...(raw.kanaMastery || {}) },
    clearedRows: Array.isArray(raw.clearedRows) ? Array.from(new Set(raw.clearedRows)) : [],
    phraseProgress: { ...(raw.phraseProgress || {}) },
    favorites: Array.isArray(raw.favorites) ? Array.from(new Set(raw.favorites)) : [],
    mistakes: { ...(raw.mistakes || {}) },
    settings: { ...def.settings, ...(raw.settings || {}) },
  };
}

/**
 * 打卡更新连胜天数（每天首次学习行为自动 +1）
 */
export function touchDailyStreak(state) {
  const today = getLocalDateStr();
  if (state.streak.lastDate === today) {
    return state;
  }
  const yesterday = getYesterdayStr();
  const nextCount = state.streak.lastDate === yesterday ? state.streak.count + 1 : 1;
  const nextBest = Math.max(state.streak.best || 0, nextCount);
  return {
    ...state,
    streak: {
      count: nextCount,
      best: nextBest,
      lastDate: today,
    },
  };
}

/**
 * 计算好感度等级与当前级进度
 */
export function getAffinityInfo(affinity = 0) {
  const levels = [
    { lv: 1, title: '初遇星光', min: 0, max: 40 },
    { lv: 2, title: '放学同行', min: 40, max: 100 },
    { lv: 3, title: '心有灵犀', min: 100, max: 180 },
    { lv: 4, title: '星空密友', min: 180, max: 280 },
    { lv: 5, title: '樱花约定', min: 280, max: 420 },
    { lv: 6, title: '专属羁绊', min: 420, max: 600 },
    { lv: 7, title: '月色告白', min: 600, max: 850 },
    { lv: 8, title: '永恒星语', min: 850, max: 1200 },
  ];

  const current =
    levels.find((l) => affinity < l.max) || levels[levels.length - 1];
  const span = Math.max(1, current.max - current.min);
  const progress = Math.min(100, Math.round(((affinity - current.min) / span) * 100));
  return { ...current, affinity, progress };
}

/**
 * 错题加权抽样：答错次数越多的条目权重越高，保证高频复现巩固
 */
export function pickWeightedItems(items, mistakesMap, keyPrefix, count) {
  if (!items || items.length === 0) return [];
  const pool = items.map((item) => {
    const key = `${keyPrefix}:${item.id}`;
    const errCount = mistakesMap?.[key] || 0;
    // 基础权重 1，每答错一次增加 2.8 倍出现概率
    return { item, weight: 1 + errCount * 2.8 };
  });

  const chosen = [];
  for (let i = 0; i < count; i++) {
    const totalWeight = pool.reduce((sum, p) => sum + p.weight, 0);
    let r = Math.random() * totalWeight;
    let picked = pool[0].item;
    for (const entry of pool) {
      r -= entry.weight;
      if (r <= 0) {
        picked = entry.item;
        break;
      }
    }
    chosen.push(picked);
  }
  return chosen;
}

/**
 * UTF-8 安全 Base64 导出存档代码（精简字段，短小易复制）
 */
export function exportSaveCode(state) {
  const payload = {
    v: 1,
    s: state.streak,
    x: state.xp,
    a: state.affinity,
    km: state.kanaMastery,
    cr: state.clearedRows,
    pp: state.phraseProgress,
    f: state.favorites,
    m: state.mistakes,
    cfg: state.settings,
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return SAVE_PREFIX + btoa(binary);
}

/**
 * 解析并校验导入的 Base64 存档代码
 */
export function parseSaveCode(rawCode) {
  if (!rawCode || typeof rawCode !== 'string') {
    throw new Error('请先粘贴存档代码');
  }
  const cleaned = rawCode.trim().replace(/\s+/g, '');
  if (!cleaned.startsWith(SAVE_PREFIX)) {
    throw new Error('存档代码格式不正确（需以 HOSHIGO1: 开头）');
  }

  const base64 = cleaned.slice(SAVE_PREFIX.length);
  let jsonStr = '';
  try {
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    jsonStr = new TextDecoder().decode(bytes);
  } catch {
    throw new Error('存档代码已损坏或复制不完整，请重新检查');
  }

  let data;
  try {
    data = JSON.parse(jsonStr);
  } catch {
    throw new Error('存档内容解析失败');
  }

  if (!data || data.v !== 1) {
    throw new Error('不支持的存档版本');
  }

  return mergeWithDefault({
    version: 1,
    streak: data.s,
    xp: Number(data.x) || 0,
    affinity: Number(data.a) || 10,
    kanaMastery: data.km || {},
    clearedRows: data.cr || [],
    phraseProgress: data.pp || {},
    favorites: data.f || [],
    mistakes: data.m || {},
    settings: data.cfg || {},
  });
}
