// 日语跟读宽松比对引擎：支持汉字 ↔ 平假名等价、片假名归一化、标点忽略与相似度打分

// 覆盖全部 60 句常用语及常见语音识别汉字输出 -> 平假名映射表（按长度降序优先替换）
const KANJI_TO_KANA_MAP = [
  ['ご馳走様でした', 'ごちそうさまでした'],
  ['ご馳走様', 'ごちそうさま'],
  ['お帰りなさい', 'おかえりなさい'],
  ['お疲れ様です', 'おつかれさまです'],
  ['お疲れ様', 'おつかれさま'],
  ['気をつけて', 'きをつけて'],
  ['気を付けて', 'きをつけて'],
  ['大丈夫', 'だいじょうぶ'],
  ['恥ずかしい', 'はずかしい'],
  ['分かりました', 'わかりました'],
  ['分かった', 'わかった'],
  ['お願いします', 'おねがいします'],
  ['お願い', 'おねがい'],
  ['もう一度', 'もういちど'],
  ['一寸待って', 'ちょっとまって'],
  ['待ってた', 'まってた'],
  ['待って', 'まって'],
  ['一緒に', 'いっしょに'],
  ['帰ろう', 'かえろう'],
  ['出会えて', 'であえて'],
  ['出逢えて', 'であえて'],
  ['会いたかった', 'あいたかった'],
  ['寂しかった', 'さびしかった'],
  ['信じてる', 'しんじてる'],
  ['信じている', 'しんじている'],
  ['頑張って', 'がんばって'],
  ['無理しないで', 'むりしないで'],
  ['無理', 'むり'],
  ['美味しい', 'おいしい'],
  ['頂きます', 'いただきます'],
  ['知らない', 'しらない'],
  ['眠れた', 'ねむれた'],
  ['綺麗', 'きれい'],
  ['可愛い', 'かわいい'],
  ['嬉しい', 'うれしい'],
  ['楽しい', 'たのしい'],
  ['大好き', 'だいすき'],
  ['好き', 'すき'],
  ['安心', 'あんしん'],
  ['約束', 'やくそく'],
  ['内緒', 'ないしょ'],
  ['先輩', 'せんぱい'],
  ['明日', 'あした'],
  ['今日', 'きょう'],
  ['今晩', 'こんばん'],
  ['有難う', 'ありがとう'],
  ['本当', 'ほんとう'],
  ['真逆', 'まさか'],
  ['成程', 'なるほど'],
  ['流石', 'さすが'],
  ['凄い', 'すごい'],
  ['勿論', 'もちろん'],
  ['馬鹿', 'ばか'],
  ['別に', 'べつに'],
  ['下さい', 'ください'],
  ['只今', 'ただいま'],
  ['嘘', 'うそ'],
  ['月', 'つき'],
  ['側', 'そば'],
  ['傍', 'そば'],
  ['今', 'いま'],
  ['気', 'き'],
  ['待', 'ま'],
].sort((a, b) => b[0].length - a[0].length);

/**
 * 将片假名转为平假名
 */
export function katakanaToHiragana(str) {
  return str.replace(/[\u30a1-\u30f6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60)
  );
}

/**
 * 归一化日语文本，便于宽松跟读比对
 */
export function normalizeJapanese(raw = '') {
  if (!raw) return '';
  let text = String(raw).trim().toLowerCase();

  // 先替换常见汉字为平假名
  for (const [kanji, kana] of KANJI_TO_KANA_MAP) {
    if (text.includes(kanji)) {
      text = text.split(kanji).join(kana);
    }
  }

  // 片假名统一转平假名
  text = katakanaToHiragana(text);

  // 去除标点、空白、表情符号、语气波浪线
  text = text.replace(
    /[\s　。、，．,.!！?？…・♪♡♥☆★「」『』()（）【】～〜\-ーっッ]/g,
    ''
  );

  // 常见口语长音/尾音宽容处理（如 おはよ ≈ おはよう，ほんと ≈ ほんとう）
  text = text
    .replace(/おう/g, 'お')
    .replace(/うう/g, 'う')
    .replace(/ええ/g, 'え')
    .replace(/ああ/g, 'あ')
    .replace(/いい/g, 'い')
    .replace(/さみし/g, 'さびし');

  return text;
}

/**
 * 计算编辑距离 (Levenshtein Distance)
 */
function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function calcSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  // 若识别结果包含目标句且长度差距不大，给予高分宽容
  if ((a.includes(b) || b.includes(a)) && Math.min(a.length, b.length) >= 2) {
    const ratio = Math.min(a.length, b.length) / Math.max(a.length, b.length);
    return Math.max(0.84, ratio);
  }
  const dist = levenshtein(a, b);
  const maxLen = Math.max(a.length, b.length);
  return Math.max(0, 1 - dist / maxLen);
}

/**
 * 评估跟读结果（支持多候选 transcript 与目标句的汉字/假名/别名交叉比对）
 * @param {string[]} transcripts 语音识别返回的一组候选文本
 * @param {{ jp: string, kana: string, aliases?: string[] }} phrase 目标口语对象
 */
export function evaluateShadowing(transcripts, phrase) {
  const candidates = (Array.isArray(transcripts) ? transcripts : [transcripts])
    .filter(Boolean)
    .map((s) => s.trim());

  if (candidates.length === 0) {
    return {
      passed: false,
      score: 0,
      percent: 0,
      tier: 'retry',
      bestTranscript: '',
      badge: '没有听清，再试一次 🎧',
      hint: '请靠近麦克风，清晰朗读一遍哦',
    };
  }

  const targets = [phrase.jp, phrase.kana, ...(phrase.aliases || [])]
    .filter(Boolean)
    .map((t) => ({ raw: t, norm: normalizeJapanese(t) }));

  let bestScore = 0;
  let bestTranscript = candidates[0];

  for (const spoken of candidates) {
    const normSpoken = normalizeJapanese(spoken);
    const rawSpokenClean = katakanaToHiragana(spoken).replace(/[\s。、！？!?.]/g, '');

    for (const target of targets) {
      // 1. 归一化后平假名比对
      const s1 = calcSimilarity(normSpoken, target.norm);
      // 2. 原始字符（直接匹配汉字）比对
      const rawTargetClean = katakanaToHiragana(target.raw).replace(/[\s。、！？!?.]/g, '');
      const s2 = calcSimilarity(rawSpokenClean, rawTargetClean);

      const score = Math.max(s1, s2);
      if (score > bestScore) {
        bestScore = score;
        bestTranscript = spoken;
      }
    }
  }

  const percent = Math.round(bestScore * 100);

  if (bestScore >= 0.72) {
    return {
      passed: true,
      score: bestScore,
      percent,
      tier: 'great',
      bestTranscript,
      badge: percent >= 92 ? '完美发音！星光满格 ✨' : '发音很棒 ✨',
      hint: '太厉害了，就像动画声优一样自然！',
    };
  }

  if (bestScore >= 0.48) {
    return {
      passed: false,
      score: bestScore,
      percent,
      tier: 'close',
      bestTranscript,
      badge: '很接近啦，再试一次 💫',
      hint: '可以切换 0.75x 慢速再听一遍细节哦',
    };
  }

  return {
    passed: false,
    score: bestScore,
    percent,
    tier: 'retry',
    bestTranscript,
    badge: '再试一次 🎧',
    hint: '听一遍示范发音，放慢语速跟读效果更好',
  };
}
