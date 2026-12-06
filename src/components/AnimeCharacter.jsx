import React from 'react';

/**
 * 原创二次元女主角「星野 ソラ (Hoshino Sora)」高精致 SVG 立绘
 * 支持 6 种表情 mood: happy | shy | surprised | gentle | excited | thinking
 * 支持说话动态嘴型 isSpeaking 与点击互动动画 bounceKey
 */
export default function AnimeCharacter({
  mood = 'happy',
  isSpeaking = false,
  size = 188,
  bounceKey = 0,
  onClick,
}) {
  const isShy = mood === 'shy';
  const isSurprised = mood === 'surprised';
  const isExcited = mood === 'excited';
  const isThinking = mood === 'thinking';
  const isGentle = mood === 'gentle';

  return (
    <div
      key={bounceKey}
      onClick={onClick}
      className={bounceKey > 0 ? 'character-bounce' : 'character-float'}
      style={{
        width: size,
        height: size,
        cursor: onClick ? 'pointer' : 'default',
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
      role={onClick ? 'button' : undefined}
      aria-label="星野ソラ"
    >
      {/* 柔和星空光环 */}
      <div
        style={{
          position: 'absolute',
          inset: '10%',
          borderRadius: '50%',
          background: isShy
            ? 'radial-gradient(circle, rgba(255,142,199,0.34) 0%, rgba(124,232,255,0.06) 62%, transparent 75%)'
            : 'radial-gradient(circle, rgba(124,232,255,0.28) 0%, rgba(167,139,250,0.12) 55%, transparent 74%)',
          filter: 'blur(10px)',
          pointerEvents: 'none',
        }}
      />

      <svg
        viewBox="0 0 240 240"
        width={size}
        height={size}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ overflow: 'visible', position: 'relative', zIndex: 1 }}
      >
        <defs>
          <linearGradient id="soraHairBack" x1="120" y1="22" x2="120" y2="225" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1e2d6b" />
            <stop offset="55%" stopColor="#2a3f8f" />
            <stop offset="100%" stopColor="#4c3d99" />
          </linearGradient>
          <linearGradient id="soraHairFront" x1="70" y1="26" x2="170" y2="165" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#283d8a" />
            <stop offset="50%" stopColor="#3b56b8" />
            <stop offset="100%" stopColor="#5b49b5" />
          </linearGradient>
          <linearGradient id="soraSkin" x1="120" y1="74" x2="120" y2="176" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fff3ec" />
            <stop offset="100%" stopColor="#ffe1d6" />
          </linearGradient>
          <linearGradient id="soraEye" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1a2666" />
            <stop offset="45%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#7ce8ff" />
          </linearGradient>
          <linearGradient id="soraUniform" x1="120" y1="168" x2="120" y2="236" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1b2a5e" />
            <stop offset="100%" stopColor="#0f183a" />
          </linearGradient>
          <linearGradient id="soraRibbon" x1="100" y1="178" x2="140" y2="215" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ff8ec7" />
            <stop offset="100%" stopColor="#e84b98" />
          </linearGradient>
          <filter id="softGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* 漂浮星芒装饰 */}
        <g filter="url(#softGlow)" opacity="0.9">
          <path
            d="M38 66 L41 73 L48 76 L41 79 L38 86 L35 79 L28 76 L35 73 Z"
            fill="#ffd66b"
          />
          <path
            d="M204 54 L206 59 L211 61 L206 63 L204 68 L202 63 L197 61 L202 59 Z"
            fill="#7ce8ff"
          />
          {isShy && (
            <path
              d="M196 112 C196 107 203 105 205 110 C207 105 214 107 214 112 C214 118 205 123 205 123 C205 123 196 118 196 112 Z"
              fill="#ff8ec7"
            />
          )}
          {isSurprised && (
            <g fill="#ffd66b">
              <rect x="195" y="76" width="5" height="17" rx="2.5" />
              <circle cx="197.5" cy="99" r="3" />
            </g>
          )}
          {isExcited && (
            <path
              d="M198 86 L201 94 L209 97 L201 100 L198 108 L195 100 L187 97 L195 94 Z"
              fill="#ff8ec7"
            />
          )}
        </g>

        {/* 后发长发轮廓 */}
        <path
          d="M52 108 C46 146 42 186 52 216 C65 224 84 226 120 226 C156 226 175 224 188 216 C198 186 194 146 188 108 C184 54 158 26 120 26 C82 26 56 54 52 108 Z"
          fill="url(#soraHairBack)"
        />

        {/* 水手服肩膀与衣领 */}
        <path
          d="M66 232 C69 194 86 176 120 176 C154 176 171 194 174 232 Z"
          fill="url(#soraUniform)"
        />
        {/* 白色水手领边 */}
        <path
          d="M84 182 L120 210 L156 182 L166 198 L120 225 L74 198 Z"
          fill="#263c82"
          stroke="#e2eeff"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* 樱粉色蝴蝶结领结 */}
        <path d="M120 206 L104 198 L107 215 Z" fill="url(#soraRibbon)" />
        <path d="M120 206 L136 198 L133 215 Z" fill="url(#soraRibbon)" />
        <path d="M117 208 L111 227 L119 224 Z" fill="#f472b6" />
        <path d="M123 208 L129 227 L121 224 Z" fill="#f472b6" />
        <circle cx="120" cy="206" r="4.5" fill="#ffd1e8" />

        {/* 脖颈与淡淡颈影 */}
        <rect x="109" y="156" width="22" height="26" rx="10" fill="url(#soraSkin)" />
        <path d="M109 162 Q120 171 131 162 L131 171 Q120 177 109 171 Z" fill="#f4bfb3" opacity="0.55" />

        {/* 可爱小耳朵 */}
        <ellipse cx="75" cy="126" rx="7" ry="10" fill="#ffe4d9" />
        <ellipse cx="165" cy="126" rx="7" ry="10" fill="#ffe4d9" />

        {/* 精致瓜子脸轮廓 */}
        <path
          d="M76 106 C76 74 94 60 120 60 C146 60 164 74 164 106 C164 139 146 164 120 166 C94 164 76 139 76 106 Z"
          fill="url(#soraSkin)"
        />

        {/* 腮红（害羞时加深） */}
        <ellipse
          cx="91"
          cy="134"
          rx={isShy ? 12 : 9}
          ry={isShy ? 6 : 4.5}
          fill="#ff85b3"
          opacity={isShy ? 0.52 : 0.28}
        />
        <ellipse
          cx="149"
          cy="134"
          rx={isShy ? 12 : 9}
          ry={isShy ? 6 : 4.5}
          fill="#ff85b3"
          opacity={isShy ? 0.52 : 0.28}
        />
        {isShy && (
          <g stroke="#ff6fa8" strokeWidth="1.4" strokeLinecap="round" opacity="0.65">
            <line x1="86" y1="133" x2="89" y2="136" />
            <line x1="91" y1="133" x2="94" y2="136" />
            <line x1="146" y1="133" x2="149" y2="136" />
            <line x1="151" y1="133" x2="154" y2="136" />
          </g>
        )}

        {/* 眉毛 */}
        <path
          d={isSurprised ? 'M87 100 Q98 93 108 98' : isThinking ? 'M88 103 Q98 99 108 102' : 'M88 104 Q98 98 108 102'}
          stroke="#27387a"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d={isSurprised ? 'M153 100 Q142 93 132 98' : isThinking ? 'M152 100 Q142 97 132 103' : 'M152 104 Q142 98 132 102'}
          stroke="#27387a"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* 眼睛组（支持 6 种情绪） */}
        {isGentle ? (
          // 温柔弯弯笑眼
          <g stroke="#1f2d68" strokeWidth="3.2" strokeLinecap="round" fill="none">
            <path d="M88 122 Q98 112 108 122" />
            <path d="M132 122 Q142 112 152 122" />
          </g>
        ) : (
          <g>
            {/* 左眼 */}
            <ellipse cx="98" cy="121" rx="10.5" ry={isSurprised ? 13 : 11.5} fill="#ffffff" />
            <ellipse cx="99" cy="122" rx="8.2" ry={isSurprised ? 9.8 : 9.4} fill="url(#soraEye)" />
            <circle cx="99" cy="122" r="4" fill="#131d4c" />
            {/* 星空高光 */}
            <circle cx="95.5" cy="117.5" r="2.7" fill="#ffffff" />
            <circle cx="102.5" cy="126.5" r="1.4" fill="#e0f7ff" />
            {/* 上睫毛 */}
            <path d="M86 116 Q98 106 109 115" stroke="#182357" strokeWidth="3.2" strokeLinecap="round" />

            {/* 右眼 */}
            <ellipse cx="142" cy="121" rx="10.5" ry={isSurprised ? 13 : 11.5} fill="#ffffff" />
            <ellipse cx="141" cy="122" rx="8.2" ry={isSurprised ? 9.8 : 9.4} fill="url(#soraEye)" />
            <circle cx="141" cy="122" r="4" fill="#131d4c" />
            <circle cx="137.5" cy="117.5" r="2.7" fill="#ffffff" />
            <circle cx="144.5" cy="126.5" r="1.4" fill="#e0f7ff" />
            <path d="M154 116 Q142 106 131 115" stroke="#182357" strokeWidth="3.2" strokeLinecap="round" />

            {isExcited && (
              <>
                <path d="M99 119 L100 121.5 L102.5 122.5 L100 123.5 L99 126 L98 123.5 L95.5 122.5 L98 121.5 Z" fill="#ffd66b" />
                <path d="M141 119 L142 121.5 L144.5 122.5 L142 123.5 L141 126 L140 123.5 L137.5 122.5 L140 121.5 Z" fill="#ffd66b" />
              </>
            )}
          </g>
        )}

        {/* 小巧鼻尖 */}
        <path d="M119.5 131 L120.5 133" stroke="#e2a89c" strokeWidth="1.6" strokeLinecap="round" />

        {/* 嘴型（朗读时自动变成轻快开口说话形态） */}
        {isSpeaking ? (
          <ellipse cx="120" cy="145" rx="6.2" ry="5.5" fill="#ec6f8f" stroke="#a63c5a" strokeWidth="1.5" />
        ) : isSurprised ? (
          <ellipse cx="120" cy="145" rx="4.5" ry="5.5" fill="#ec6f8f" stroke="#a63c5a" strokeWidth="1.4" />
        ) : isExcited ? (
          <path d="M112 142 Q120 153 128 142 Z" fill="#f07898" stroke="#a63c5a" strokeWidth="1.5" />
        ) : isShy ? (
          <path d="M115 144 Q118 147 120 144 Q122 147 125 144" stroke="#b95670" strokeWidth="2" strokeLinecap="round" fill="none" />
        ) : isThinking ? (
          <path d="M115 145 Q120 143 125 145" stroke="#b95670" strokeWidth="2" strokeLinecap="round" fill="none" />
        ) : (
          <path d="M113 142 Q120 149 127 142" stroke="#b95670" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        )}

        {/* 前刘海 + 两侧修饰鬓发 */}
        <path
          d="M66 106 C64 62 88 32 120 32 C152 32 176 62 174 106 C172 134 168 162 161 182 C157 160 159 132 158 106 C152 98 146 84 142 74 C140 90 135 103 128 110 C126 95 123 82 119 72 C114 86 108 100 100 109 C98 96 96 84 95 75 C89 88 84 98 81 108 C80 132 83 160 79 182 C72 162 68 134 66 106 Z"
          fill="url(#soraHairFront)"
        />

        {/* 呆毛（星夜小天线） */}
        <path
          d="M120 33 C124 18 138 14 145 22 C136 22 128 26 125 34 Z"
          fill="#3f5dc2"
        />

        {/* 天使光环发丝高光 */}
        <path
          d="M84 72 Q102 62 118 67"
          stroke="#9be7ff"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.48"
        />
        <path
          d="M134 67 Q148 64 158 74"
          stroke="#9be7ff"
          strokeWidth="2.8"
          strokeLinecap="round"
          opacity="0.45"
        />

        {/* 金色四芒星发卡（标志性配饰） */}
        <g transform="translate(148, 72) rotate(12)" filter="url(#softGlow)">
          <path
            d="M0 -11 L3 -3 L11 0 L3 3 L0 11 L-3 3 L-11 0 L-3 -3 Z"
            fill="#ffd66b"
            stroke="#fff7d6"
            strokeWidth="1"
          />
          <circle cx="0" cy="0" r="2.2" fill="#ffffff" />
        </g>
      </svg>
    </div>
  );
}
