import { lazy, Suspense, type ReactNode } from 'react';
import { DashboardSkeleton } from '@/components/DashboardStates';
import { RightsCard } from '@/components/RightsGuard';
import { ENTITIES, type EntityKey } from '@/lib/journey/rules';
import { usePermissions, type Permissions } from '@/lib/permissions';
import { t } from '@/i18n';

const OwnArea = lazy(() => import('@/pages/OwnArea'));

/**
 * The switch around the start page (rights stage 1, package C, 22.12.2026).
 *
 * The overview is written for somebody who reads every list: with fewer rights
 * it drew empty tiles and „0 / 0“ — a wrong picture, not a locked one. So the
 * REPORTED rights decide what the start page is, before the overview is loaded
 * (it is the child of this gate and a lazy chunk: no code, no data call for
 * anybody who does not get it):
 *
 *   full     an administrator, or all records readable on every list of the
 *            dashboard → the overview
 *   own      some right on at least one list → „Dein Bereich“
 *   none     no right on any list → the card „nicht freigegeben“
 *   unknown  the rights could not be read → the card with „Erneut versuchen“
 *
 * The lists of the dashboard are the entities of this build (`ENTITIES`, the
 * same set as `APP_IDS`). The plan has no word for „the lists the overview
 * reads“, so every list counts — the strict reading, with and without a plan.
 */
export type StartView = 'loading' | 'unknown' | 'full' | 'own' | 'none';

export function startViewOf(perms: Pick<Permissions, 'status' | 'admin' | 'stateOf'>): StartView {
  if (perms.status === 'loading') return 'loading';
  if (perms.status === 'unknown') return 'unknown';
  const states = (Object.keys(ENTITIES) as EntityKey[]).map(e => perms.stateOf(e));
  if (perms.admin || (states.length > 0 && states.every(s => s === 'all'))) return 'full';
  return states.some(s => s !== 'none') ? 'own' : 'none';
}

export function RightsGate({ children }: { children: ReactNode }) {
  const perms = usePermissions();
  const view = startViewOf(perms);
  if (view === 'loading') return <DashboardSkeleton />;
  if (view === 'unknown') {
    return <RightsCard kind="unknown" title={t('rights_unknown_title')} text={t('rights_unknown_text')} onRetry={perms.retry} />;
  }
  if (view === 'none') {
    return <RightsCard kind="denied" title={t('rights_none_title')} text={t('rights_none_text')} home={false} />;
  }
  // the skeleton stays until the chunk is there: no blank frame between loader and page
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <div data-start-view={view} className="contents">
        {view === 'full' ? children : <OwnArea />}
      </div>
    </Suspense>
  );
}
