import { useT } from '../lib/i18n';

interface Props {
  maximized: boolean;
}

/** Flat minimize / maximize / close buttons for the frameless window (Windows & Linux). */
export default function WindowControls({ maximized }: Props) {
  const t = useT();
  const w = window.api.win;
  return (
    <div className="wc">
      <button className="wc-btn" onClick={w.minimize} aria-label={t('win_min')} title={t('win_min')}>
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M0 5.5h10" stroke="currentColor" strokeWidth="1" fill="none" /></svg>
      </button>
      <button className="wc-btn" onClick={w.toggleMaximize} aria-label={maximized ? t('win_restore') : t('win_max')} title={maximized ? t('win_restore') : t('win_max')}>
        {maximized ? (
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
            <path d="M2.5 2.5V0.5h7v7h-2M0.5 2.5h7v7h-7z" stroke="currentColor" strokeWidth="1" fill="none" />
          </svg>
        ) : (
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><rect x="0.5" y="0.5" width="9" height="9" stroke="currentColor" strokeWidth="1" fill="none" /></svg>
        )}
      </button>
      <button className="wc-btn close" onClick={w.close} aria-label={t('win_close')} title={t('win_close')}>
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M0.5 0.5l9 9M9.5 0.5l-9 9" stroke="currentColor" strokeWidth="1" fill="none" /></svg>
      </button>
    </div>
  );
}
