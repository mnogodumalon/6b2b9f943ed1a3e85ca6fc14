import { useEffect, useState, type ReactNode } from 'react';
import { IconCheck, IconFlag } from '@tabler/icons-react';
import { routeHash } from '@/lib/host';
import { BUNDLE_VERSION, errorTags } from '@/lib/sentry';
import { loadRights } from '@/lib/permissions';
import { t } from '@/i18n';

const APPGROUP_ID = '6b2b9f943ed1a3e85ca6fc14';

/**
 * „Fehler melden“ (rights stage 1, 22.12.2026). Repairing rewrites the
 * application, so only an administrator starts it. Everybody else who meets
 * an error of the dashboard reports it: one call, kept with the application
 * (the same error again raises its counter), read by its administrators.
 * Nothing about the person is sent.
 */
export async function sendErrorReport(error: { message?: string; stack?: string } | null | undefined): Promise<boolean> {
  const stack = String(error?.stack ?? '').split('\n').map(l => l.trim()).filter(Boolean);
  // the top line of the error: the first frame, not the message repeated
  const top = stack.find(l => l.startsWith('at ') || l.includes('@')) ?? stack[1] ?? stack[0] ?? '';
  try {
    const res = await fetch(`/claude/orchestrate/${encodeURIComponent(APPGROUP_ID)}/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        kind: 'error',
        text: String(error?.message || 'Unknown error').slice(0, 500),
        top: top.slice(0, 300),
        route: routeHash(),
        version: BUNDLE_VERSION || '',
        commit: errorTags().deploy_sha ?? '',
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Is the person an administrator? null while that is not known yet. Unknown rights are no administrator. */
export function useIsAdmin(): boolean | null {
  const [admin, setAdmin] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    void loadRights().then(r => { if (alive) setAdmin(r?.admin === true); });
    return () => { alive = false; };
  }, []);
  return admin;
}

const BUTTON = 'inline-flex items-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-3 py-1.5 text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50';

export function ReportErrorButton({ error }: { error: { message?: string; stack?: string } | null | undefined }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const send = async () => {
    setState('sending');
    setState((await sendErrorReport(error)) ? 'sent' : 'failed');
  };
  if (state === 'sent') {
    return (
      <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground" role="status" data-error-reported="">
        <IconCheck size={14} className="text-success" aria-hidden="true" />
        {t('report_error_sent')}
      </p>
    );
  }
  return (
    <span className="inline-flex flex-col items-center gap-1">
      <button type="button" onClick={() => { void send(); }} disabled={state === 'sending'} className={BUTTON} data-report-error="">
        <IconFlag size={14} aria-hidden="true" />
        {state === 'sending' ? t('report_error_sending') : t('report_error')}
      </button>
      {state === 'failed' && <span className="text-sm text-destructive" role="alert">{t('report_error_failed')}</span>}
    </span>
  );
}

/** The second button of an error card: „Reparieren“ for an administrator (`repair`), „Fehler melden“ for
 *  everybody else, nothing while the rights are still on their way. */
export function RepairOrReport({ error, repair }: { error: { message?: string; stack?: string } | null | undefined; repair: ReactNode }) {
  const admin = useIsAdmin();
  if (admin === null) return null;
  return admin ? <>{repair}</> : <ReportErrorButton error={error} />;
}
