import { fmt } from '../lib/tokens';
import { useT } from '../lib/i18n';

interface Props {
  contextMax: number | null;
  contextUsed: number;
  sessionTotal: number;
  tokPerSec: number | null;
  estimated: boolean;
}

export default function StatusBar(p: Props) {
  const t = useT();
  const pct = p.contextMax ? Math.min(100, (p.contextUsed / p.contextMax) * 100) : 0;
  const level = pct > 90 ? 'hot' : pct > 70 ? 'warm' : 'ok';
  const tilde = p.estimated ? '~' : '';

  return (
    <div className="status">
      <div className="st-item" title={t('st_context_tip')}>
        <span className="st-k">{t('st_context')}</span>
        <span className="meter"><span className={`meter-fill ${level}`} style={{ width: `${Math.max(pct, p.contextUsed ? 1.5 : 0)}%` }} /></span>
        <span>{tilde}{fmt(p.contextUsed)} / {p.contextMax ? fmt(p.contextMax) : '?'}</span>
        {p.contextMax ? <span className="st-k">{pct < 10 ? pct.toFixed(1) : Math.round(pct)}%</span> : null}
      </div>
      <div className="st-item" title={t('st_used_tip')}>
        <span className="st-k">{t('st_used')}</span>
        {tilde}{fmt(p.sessionTotal)} tok
      </div>
      <div className="st-item" title={t('st_speed_tip')}>
        <span className="st-k">{t('st_speed')}</span>
        {p.tokPerSec ? `${p.tokPerSec.toFixed(1)} tok/s` : '–'}
      </div>
    </div>
  );
}
