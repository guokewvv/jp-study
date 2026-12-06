import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Volume2,
  Copy,
  Check,
  Upload,
  Download,
  Smartphone,
  Trash2,
  Sparkles,
  Mic,
  AlertTriangle,
  Headphones,
} from 'lucide-react';
import { exportSaveCode, parseSaveCode } from '../utils/storage';
import {
  playGreetingAudio,
  unlockSpeechAudio,
  getJapaneseVoices,
  setPreferredVoiceURI,
  subscribeVoicesChanged,
  isRecognitionSupported,
} from '../utils/speech';

export default function SettingsView({
  progress,
  onUpdateSettings,
  onImportProgress,
  onResetProgress,
  onTriggerBurst,
}) {
  const [copied, setCopied] = useState(false);
  const [importText, setImportText] = useState('');
  const [importMsg, setImportMsg] = useState(null); // { type: 'ok' | 'err', text: string }
  const [confirmReset, setConfirmReset] = useState(false);
  const [jaVoices, setJaVoices] = useState(() => getJapaneseVoices());
  const [isTestingVoice, setIsTestingVoice] = useState(false);

  const selectedVoiceURI = progress.settings.voiceURI || '';
  const saveCode = useMemo(() => exportSaveCode(progress), [progress]);
  const recognitionOk = useMemo(() => isRecognitionSupported(), []);

  const refreshVoices = useCallback(() => {
    setJaVoices(getJapaneseVoices());
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeVoicesChanged((voices) => {
      setJaVoices(voices);
    });
    refreshVoices();
    const t1 = setTimeout(refreshVoices, 300);
    return () => {
      unsubscribe();
      clearTimeout(t1);
    };
  }, [refreshVoices]);

  const handleVoiceChange = (nextURI) => {
    unlockSpeechAudio();
    setPreferredVoiceURI(nextURI);
    onUpdateSettings({ voiceURI: nextURI });
  };

  const handleTestVoice = () => {
    unlockSpeechAudio();
    playGreetingAudio(
      'test',
      'おはよう！星语日语の音声テストだよ。今日も一緒に頑張ろうね！',
      {
        rate: progress.settings.speechRate || 1.0,
        voiceURI: selectedVoiceURI,
        onStart: () => setIsTestingVoice(true),
        onEnd: () => setIsTestingVoice(false),
        onError: () => setIsTestingVoice(false),
      }
    );
  };

  const handleCopyCode = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(saveCode);
      } else {
        throw new Error('fallback');
      }
    } catch {
      const ta = document.createElement('textarea');
      ta.value = saveCode;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, saveCode.length);
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleImport = () => {
    try {
      const parsed = parseSaveCode(importText);
      onImportProgress(parsed);
      const kanaCount = Object.values(parsed.kanaMastery || {}).filter((v) => v >= 2).length;
      setImportMsg({
        type: 'ok',
        text: `存档导入成功！已恢复：${parsed.streak.count}天连胜 · ${kanaCount}个假名 · 好感度♥${parsed.affinity}`,
      });
      setImportText('');
      onTriggerBurst('存档已无损恢复 ✨');
    } catch (err) {
      setImportMsg({
        type: 'err',
        text: err.message || '导入失败，请检查存档代码是否完整',
      });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <header>
        <h2 style={{ fontSize: 19, fontWeight: 800 }}>存档与学习设置</h2>
        <p style={{ fontSize: 12, color: 'var(--text-sub)', marginTop: 2 }}>
          本地自动保存进度 · 支持换机 Base64 无损迁移
        </p>
      </header>

      {/* 星语专属高音质语音状态栏 */}
      <section className="glass-card glass-card-glow" style={{ padding: 15, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 14.5 }}>
            <Headphones size={17} color="#7ce8ff" />
            日语语音引擎
          </div>
          <button
            type="button"
            className="btn-primary"
            style={{ minHeight: 36, padding: '0 13px', fontSize: 12.5, borderRadius: 12 }}
            onClick={handleTestVoice}
          >
            <Volume2 size={15} />
            {isTestingVoice ? '播放中…' : '测试发声'}
          </button>
        </div>

        <div
          style={{
            padding: '11px 12px',
            borderRadius: 14,
            background: 'rgba(8, 15, 38, 0.76)',
            border: '1px solid rgba(124, 232, 255, 0.28)',
            fontSize: 12,
            color: 'var(--text-sub)',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            lineHeight: 1.5,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <span
              style={{
                padding: '2px 7px',
                borderRadius: 999,
                fontSize: 10.5,
                fontWeight: 800,
                color: '#ffd66b',
                background: 'rgba(255, 214, 107, 0.16)',
                border: '1px solid rgba(255, 214, 107, 0.4)',
              }}
            >
              已启用
            </span>
            <strong style={{ color: '#f3f7ff', fontSize: 12.5 }}>
              星语专属高音质语音（Nanami Neural 离线音频）
            </strong>
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-sub)' }}>
            全套 46 清音与 60 句剧场口语均采用预生成静态 MP3 音频，iPhone 全屏直出自然甜美声线，告别机械音；异常时自动回退浏览器语音兜底。
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <Mic size={13} color={recognitionOk ? '#4ade80' : '#fbbf24'} />
            跟读识别：{recognitionOk ? '已就绪 (ja-JP)' : '当前浏览器不支持，已自动降级为听读模式'}
          </div>
        </div>

        {/* 默认朗读语速 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 13.5, fontWeight: 600 }}>默认朗读语速</span>
          <div style={{ display: 'flex', gap: 7 }}>
            {[1.0, 0.75].map((r) => (
              <button
                key={r}
                type="button"
                className={`btn-glass ${progress.settings.speechRate === r ? 'active' : ''}`}
                style={{ minHeight: 34, padding: '0 12px', fontSize: 12.5 }}
                onClick={() => onUpdateSettings({ speechRate: r })}
              >
                {r === 1.0 ? '1.0x 正常' : '0.75x 慢速'}
              </button>
            ))}
          </div>
        </div>

        {/* 星光音效开关 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 13.5, fontWeight: 600 }}>答题星光音效</span>
          <button
            type="button"
            className={`btn-glass ${progress.settings.soundEffects ? 'active' : ''}`}
            style={{ minHeight: 34, padding: '0 14px', fontSize: 12.5 }}
            onClick={() => onUpdateSettings({ soundEffects: !progress.settings.soundEffects })}
          >
            {progress.settings.soundEffects ? '已开启 ✨' : '已静音'}
          </button>
        </div>

        {/* 兜底浏览器声线（折叠在细节区，仅 MP3 加载失败时使用） */}
        {jaVoices.length > 0 && (
          <details style={{ fontSize: 12, color: 'var(--text-dim)' }}>
            <summary style={{ cursor: 'pointer', padding: '2px 0' }}>
              兜底浏览器声线设置（仅 MP3 异常时启用）
            </summary>
            <div style={{ marginTop: 8 }}>
              <select
                value={selectedVoiceURI}
                onChange={(e) => handleVoiceChange(e.target.value)}
                style={{
                  width: '100%',
                  height: 40,
                  padding: '0 10px',
                  borderRadius: 12,
                  background: 'rgba(6, 12, 32, 0.9)',
                  border: '1px solid rgba(148, 197, 255, 0.25)',
                  color: '#f3f7ff',
                  fontSize: 12.5,
                  outline: 'none',
                }}
              >
                <option value="">自动优选高音质系统声线</option>
                {jaVoices.map((voice) => {
                  const suffix = (voice.voiceURI || '').split('.').pop();
                  return (
                    <option key={voice.voiceURI} value={voice.voiceURI}>
                      {`${voice.name} (${voice.localService ? '本地' : '在线'} - ${suffix})`}
                    </option>
                  );
                })}
              </select>
            </div>
          </details>
        )}
      </section>

      {/* 导出存档代码 */}
      <section className="glass-card" style={{ padding: 15, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 14.5 }}>
          <Download size={17} color="#7ce8ff" />
          导出存档代码（换机备份）
        </div>
        <p style={{ fontSize: 12, color: 'var(--text-sub)', lineHeight: 1.5 }}>
          一键复制下方 Base64 存档文本，包含你的五十音进度、口语收藏、好感度、连胜天数与错题本。
        </p>

        <textarea
          readOnly
          value={saveCode}
          rows={3}
          onFocus={(e) => e.target.select()}
          style={{
            width: '100%',
            padding: 10,
            borderRadius: 13,
            background: 'rgba(6, 11, 28, 0.85)',
            border: '1px solid rgba(124, 232, 255, 0.25)',
            color: '#a5f3fc',
            fontSize: 11.5,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            resize: 'none',
            wordBreak: 'break-all',
          }}
        />

        <button type="button" className="btn-primary" style={{ width: '100%' }} onClick={handleCopyCode}>
          {copied ? <Check size={18} /> : <Copy size={18} />}
          {copied ? '已复制到剪贴板 ✨' : '一键复制存档代码'}
        </button>
      </section>

      {/* 导入存档代码 */}
      <section className="glass-card" style={{ padding: 15, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 14.5 }}>
          <Upload size={17} color="#ff8ec7" />
          导入存档代码
        </div>

        <textarea
          value={importText}
          onChange={(e) => {
            setImportText(e.target.value);
            if (importMsg) setImportMsg(null);
          }}
          placeholder="在此粘贴以 HOSHIGO1: 开头的存档代码..."
          rows={3}
          style={{
            width: '100%',
            padding: 10,
            borderRadius: 13,
            background: 'rgba(6, 11, 28, 0.85)',
            border: '1px solid rgba(148, 197, 255, 0.25)',
            color: '#fff',
            fontSize: 12,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            resize: 'none',
          }}
        />

        {importMsg && (
          <div
            style={{
              padding: '8px 12px',
              borderRadius: 12,
              fontSize: 12,
              fontWeight: 600,
              color: importMsg.type === 'ok' ? '#86efac' : '#fda4af',
              background:
                importMsg.type === 'ok'
                  ? 'rgba(74, 222, 128, 0.14)'
                  : 'rgba(251, 113, 133, 0.15)',
              border: `1px solid ${
                importMsg.type === 'ok'
                  ? 'rgba(74, 222, 128, 0.35)'
                  : 'rgba(251, 113, 133, 0.4)'
              }`,
            }}
          >
            {importMsg.text}
          </div>
        )}

        <button
          type="button"
          className="btn-sakura"
          style={{ width: '100%', minHeight: 46 }}
          disabled={!importText.trim()}
          onClick={handleImport}
        >
          <Sparkles size={17} />
          恢复存档进度
        </button>
      </section>

      {/* iPhone 主屏幕安装提示 */}
      <section className="glass-card" style={{ padding: 15 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 14 }}>
          <Smartphone size={17} color="#ffd66b" />
          iPhone 全屏原生 App 体验指南
        </div>
        <ol
          style={{
            marginTop: 8,
            paddingLeft: 18,
            fontSize: 12,
            color: 'var(--text-sub)',
            lineHeight: 1.75,
          }}
        >
          <li>使用 iPhone 的 <strong>Safari 浏览器</strong>打开本页面。</li>
          <li>点击底部工具栏中间的 <strong>分享图标（⎋）</strong>。</li>
          <li>下滑选择 <strong>「添加到主屏幕」</strong>，即可全屏无地址栏沉浸学习！</li>
        </ol>
      </section>

      {/* 重置本地存档 */}
      <section className="glass-card" style={{ padding: 14, borderColor: 'rgba(251, 113, 133, 0.24)' }}>
        {!confirmReset ? (
          <button
            type="button"
            className="btn-glass"
            style={{ width: '100%', minHeight: 42, color: '#fda4af', borderColor: 'rgba(251, 113, 133, 0.3)' }}
            onClick={() => setConfirmReset(true)}
          >
            <Trash2 size={15} />
            重置本地学习进度
          </button>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#fda4af', fontWeight: 700 }}>
              <AlertTriangle size={15} />
              确定要清空全部本地进度吗？（建议先导出存档备份）
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                className="btn-glass"
                style={{ minHeight: 40 }}
                onClick={() => setConfirmReset(false)}
              >
                取消
              </button>
              <button
                type="button"
                style={{
                  minHeight: 40,
                  borderRadius: 14,
                  background: 'rgba(244, 63, 94, 0.85)',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: 13,
                }}
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                }}
              >
                确认清空
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
