import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { IconLock, IconPlugConnectedX } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { DashboardSkeleton } from '@/components/DashboardStates';
import { usePermissions } from '@/lib/permissions';
import { t } from '@/i18n';

/**
 * The page checks for itself (rights stage 1, 22.12.2026) — a link that is
 * not drawn is no protection against an address typed in or kept as a bookmark.
 *
 * - `verwaltung/*` changes the application: administrators only.
 * - `oeffentliche-seiten/*` is the place where public pages are made and
 *   their entries counted: administrators only (Denys, 22.12.2026). The
 *   visitors' pages themselves (`#/public/…`) are no route of this guard.
 * - `intents/<slug>` is a flow: only for a person who may run it
 *   (lib/permissions.ts `mayRun`).
 * Anybody else gets a card with a sentence — no form, no raw error. While the
 * rights load: the skeleton. When they cannot be read: the card with „Erneut
 * versuchen“ — unknown is never allowed, for an administrator neither.
 */

type Need = { kind: 'admin' } | { kind: 'flow'; slug: string } | null;

export function needOf(pathname: string): Need {
  const path = pathname.replace(/^\/+|\/+$/g, '');
  if (path === 'verwaltung' || path.startsWith('verwaltung/')) return { kind: 'admin' };
  if (path === 'oeffentliche-seiten' || path.startsWith('oeffentliche-seiten/')) return { kind: 'admin' };
  const flow = /^intents\/([^/]+)/.exec(path);
  return flow ? { kind: 'flow', slug: flow[1] } : null;
}

export function RightsCard({ kind, title, text, onRetry, home = true }: {
  kind: 'denied' | 'unknown';
  title: string;
  text: string;
  onRetry?: () => void;
  /** false on the start page itself: there is nowhere to send the person */
  home?: boolean;
}) {
  const Icon = kind === 'unknown' ? IconPlugConnectedX : IconLock;
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4" role="status" data-rights-card={kind}>
      <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center">
        <Icon size={22} className="text-muted-foreground" />
      </div>
      <div className="text-center max-w-md px-4">
        <h2 className="font-semibold text-foreground mb-1">{title}</h2>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
      <div className="flex gap-2">
        {onRetry
          ? <Button variant="outline" size="sm" onClick={onRetry}>{t('retry')}</Button>
          : home ? <Button variant="outline" size="sm" asChild><a href="#/">{t('rights_home')}</a></Button> : null}
      </div>
    </div>
  );
}

export function RightsGuard({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const perms = usePermissions();
  const need = needOf(pathname);
  if (!need) return <>{children}</>;
  if (perms.status === 'loading') return <DashboardSkeleton />;
  if (perms.status === 'unknown') {
    return <RightsCard kind="unknown" title={t('rights_unknown_title')} text={t('rights_unknown_text')} onRetry={perms.retry} />;
  }
  if (need.kind === 'admin' && !perms.admin) {
    return <RightsCard kind="denied" title={t('rights_admin_title')} text={t('rights_admin_text')} />;
  }
  if (need.kind === 'flow' && !perms.canRun(need.slug)) {
    return <RightsCard kind="denied" title={t('rights_flow_title')} text={t('rights_flow_text')} />;
  }
  return <>{children}</>;
}
