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
  RefreshCw,
} from 'lucide-react';
import { exportSaveCode, parseSaveCode } from '../utils/storage';
import {
  speakJapanese,
  unlockSpeechAudio,
  getJapaneseVoices,
  selectJapaneseVoice,
  setPreferredVoiceURI,
  subscribeVoicesChanged,
  isHighQualityJapaneseVoice,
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
    const list = getJapaneseVoices();
    setJaVoices(list);
    return list;
  }, []);

  // 监听浏览器 voiceschanged 并针对 iOS Safari 延迟加载做兜底刷新
  useEffect(() => {
    const unsubscribe = subscribeVoicesChanged((voices) => {
      setJaVoices(voices);
    });
    refreshVoices();
    const t1 = setTimeout(refreshVoices, 260);
    const t2 = setTimeout(refreshVoices, 900);
    return () => {
      unsubscribe();
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [refreshVoices]);

  const activeVoice = useMemo(
    () => selectJapaneseVoice(selectedVoiceURI, jaVoices),
    [selectedVoiceURI, jaVoices]
  );

  const autoBestVoice = useMemo(
    () => selectJapaneseVoice('', jaVoices),
    [jaVoices]
  );

  const handleVoiceChange = (nextURI) => {
    unlockSpeechAudio();
    setPreferredVoiceURI(nextURI);
    onUpdateSettings({ voiceURI: nextURI });
    refreshVoices();
  };

  const handleTestVoice = () => {
    unlockSpeechAudio();
    refreshVoices();
    setPreferredVoiceURI(selectedVoiceURI);
    speakJapanese('おはよう！星语日语の音声テストだよ。今日も一緒に頑張ろうね！', {
      rate: progress.settings.speechRate || 1.0,
      voiceURI: selectedVoiceURI,
      onStart: () => setIsTestingVoice(true),
      onEnd: () => setIsTestingVoice(false),
      onError: () => setIsTestingVoice(false),
    });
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

      {/* 日语声线选择与语音偏好 */}
      <section className="glass-card glass-card-glow" style={{ padding: 15, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 14.5 }}>
            <Volume2 size={17} color="#7ce8ff" />
            日语声线与语音设置
          </div>
          <button
            type="button"
            className="pill-badge"
            style={{ fontSize: 11, padding: '4px 9px', color: 'var(--text-sub)' }}
            onClick={() => {
              unlockSpeechAudio();
              refreshVoices();
            }}
            title="重新扫描系统日语声线"
          >
            <RefreshCw size={11} />
            刷新({jaVoices.length})
          </button>
        </div>

        {/* 声线选择器 + 试听当前声线按钮 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label
            htmlFor="jp-voice-select"
            style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-sub)' }}
          >
            朗读声线选择（已识别 {jaVoices.length} 个日语声线）
          </label>

          <div style={{ display: 'flex', gap: 8, alignItems: 'stretch' }}>
            <select
              id="jp-voice-select"
              value={selectedVoiceURI}
              onChange={(e) => handleVoiceChange(e.target.value)}
              style={{
                flex: 1,
                minWidth: 0,
                height: 44,
                padding: '0 10px',
                borderRadius: 13,
                background: 'rgba(6, 12, 32, 0.9)',
                border: '1px solid rgba(124, 232, 255, 0.34)',
                color: '#f3f7ff',
                fontSize: 13,
                fontWeight: 600,
                outline: 'none',
              }}
            >
              <option value="">
                ✨ 自动优选高音质
                {autoBestVoice
                  ? ` (${autoBestVoice.name} - ${autoBestVoice.voiceURI.split('.').pop()})`
                  : ''}
              </option>
              {jaVoices.map((voice) => {
                const suffix = (voice.voiceURI || '').split('.').pop();
                return (
                  <option key={voice.voiceURI} value={voice.voiceURI}>
                    {`${voice.name} (${voice.localService ? '本地' : '在线'} - ${suffix})`}
                  </option>
                );
              })}
            </select>

            <button
              type="button"
              className="btn-primary"
              style={{
                minHeight: 44,
                padding: '0 13px',
                fontSize: 12.5,
                borderRadius: 13,
                flexShrink: 0,
              }}
              onClick={handleTestVoice}
            >
              <Volume2 size={15} />
              {isTestingVoice ? '朗读中…' : '试听当前声线'}
            </button>
          </div>
        </div>

        {/* 当前生效引擎信息 & iOS 高品质语音提示 */}
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 13,
            background: 'rgba(8, 15, 38, 0.72)',
            border: '1px solid rgba(148, 197, 255, 0.16)',
            fontSize: 12,
            color: 'var(--text-sub)',
            display: 'flex',
            flexDirection: 'column',
            gap: 5,
            lineHeight: 1.5,
          }}
        >
          <div>
            当前生效声线：
            <strong style={{ color: 'var(--cyan)' }}>
              {activeVoice
                ? `${activeVoice.name} (${activeVoice.localService ? '本地' : '在线'} - ${(activeVoice.voiceURI || '').split('.').pop()})`
                : '系统默认日语 (ja-JP)'}
            </strong>
            {activeVoice && isHighQualityJapaneseVoice(activeVoice) && (
              <span
                style={{
                  marginLeft: 6,
                  padding: '1px 6px',
                  borderRadius: 999,
                  fontSize: 10.5,
                  fontWeight: 700,
                  color: '#ffd66b',
                  background: 'rgba(255, 214, 107, 0.15)',
                  border: '1px solid rgba(255, 214, 107, 0.35)',
                }}
              >
                高音质
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <Mic size={13} color={recognitionOk ? '#4ade80' : '#fbbf24'} />
            跟读识别：{recognitionOk ? '已就绪 (ja-JP)' : '当前浏览器不支持，已自动降级为听读模式'}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 1 }}>
            iOS 音质优化提示：若声音偏机械，可在 iPhone「设置 → 辅助功能 → 朗读内容 → 声音 → 日语」下载 <strong>Kyoko（优化/高品质）</strong> 或 <strong>Siri</strong> 声线，刷新即可自动优选。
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
      </section>

      {/* 导出存档代码 */}
      <section className="glass-card" style={{ padding: 15, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 14.5 }}>
          <Download size={17} color="#7ce8ff" />
          导出存档代码（换机备份）
        </div>
        <p style={{ fontSize: 12, color: 'var(--text-sub)', lineHeight: 1.5 }}>
          一键复制下方 Base64 存档文本，包含你的五十音进度、口语收藏、声线偏好、好感度、连胜天数与错题本。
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
