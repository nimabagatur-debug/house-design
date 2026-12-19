'use client';
import { useEditor } from '@/store/editor';
import { Icon } from './Icon';
import { t } from '@/lib/i18n';

export function LangTheme({ compact = false }: { compact?: boolean }) {
  const lang = useEditor((s) => s.lang), theme = useEditor((s) => s.theme), setLang = useEditor((s) => s.setLang), setTheme = useEditor((s) => s.setTheme);
  return (
    <div className="flex items-center gap-1.5">
      <div className="flex overflow-hidden rounded-xl border border-line dark:border-line-dark" role="group" aria-label="Language">
        {(['mn', 'en'] as const).map((l) => (
          <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l}
            className={`px-2.5 py-1.5 text-xs font-extrabold ${lang === l ? 'bg-ink text-white dark:bg-slate-100 dark:text-ink' : 'bg-white text-ink-soft dark:bg-panel-dark dark:text-slate-400'}`}>{l === 'mn' ? 'МН' : 'EN'}</button>
        ))}
      </div>
      <button type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={t('theme') + ': ' + (theme === 'dark' ? t('dark') : t('light'))} title={t('theme')}
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-line text-ink hover:bg-paper dark:border-line-dark dark:text-slate-200 dark:hover:bg-paper-dark">
        <Icon n={theme === 'dark' ? 'sun' : 'moon'} size={18} />
      </button>
      {!compact && null}
    </div>
  );
}
