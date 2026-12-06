import type { BackendKind, Lang, Settings } from '../types';
import { PRESETS } from '../lib/backends';
import { useT } from '../lib/i18n';

interface Props {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  onClose: () => void;
  onRefresh: () => void;
  status: string;
  online: boolean;
}

const LANGS: { id: Lang; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'ru', label: 'Русский' },
];

export default function SettingsPanel({ settings, onChange, onClose, onRefresh, status, online }: Props) {
  const t = useT();
  const pickBackend = (kind: BackendKind) => onChange({ backend: kind, baseUrl: PRESETS[kind].baseUrl, model: '' });

  return (
    <div className="overlay" onClick={onClose}>
      <aside className="panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t('settings')}>
        <div className="panel-head">
          <span>{t('settings')}</span>
          <button className="ghost" onClick={onClose} aria-label={t('close')}>✕</button>
        </div>

        <div className="field">
          <span className="label">{t('language')}</span>
          <div className="radios" role="radiogroup">
            {LANGS.map((l) => (
              <button key={l.id} role="radio" aria-checked={settings.lang === l.id} className={`radio ${settings.lang === l.id ? 'on' : ''}`} onClick={() => onChange({ lang: l.id })}>
                <span className="radio-dot">{settings.lang === l.id ? '●' : '○'}</span>
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="label">{t('backend')}</span>
          <div className="radios" role="radiogroup">
            {(Object.keys(PRESETS) as BackendKind[]).map((k) => (
              <button key={k} role="radio" aria-checked={settings.backend === k} className={`radio ${settings.backend === k ? 'on' : ''}`} onClick={() => pickBackend(k)}>
                <span className="radio-dot">{settings.backend === k ? '●' : '○'}</span>
                {PRESETS[k].label}
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span className="label">{t('base_url')}</span>
          <input value={settings.baseUrl} onChange={(e) => onChange({ baseUrl: e.target.value })} spellCheck={false} />
          <small className={online ? 'good' : 'bad'}>
            {status}{' '}
            <button className="linkbtn" onClick={(e) => { e.preventDefault(); onRefresh(); }}>{t('reconnect')}</button>
          </small>
        </label>

        <label className="field">
          <span className="label">{t('temperature')} · {settings.temperature.toFixed(2)}</span>
          <input type="range" min={0} max={2} step={0.05} value={settings.temperature} onChange={(e) => onChange({ temperature: Number(e.target.value) })} />
        </label>

        <label className="field">
          <span className="label">{t('ctx_override')}</span>
          <input type="number" min={0} step={512} value={settings.manualContext} onChange={(e) => onChange({ manualContext: Math.max(0, Number(e.target.value) || 0) })} />
        </label>

        <label className="field">
          <span className="label">{t('system_prompt')}</span>
          <textarea rows={5} value={settings.systemPrompt} onChange={(e) => onChange({ systemPrompt: e.target.value })} placeholder={t('system_ph')} />
        </label>
      </aside>
    </div>
  );
}
