/**
 * What the signed-in person may do — from the rights the platform reports
 * (rights stage 1, 22.12.2026; before: 05.10.2026 with "unknown means allowed").
 *
 * Per list one of three states, from the REPORTED rights, never from the data
 * (under REST v1 "only my own" and "empty" look the same in the data):
 *   all  — may read every record of the list
 *   own  — only the records the person made
 *   none — the list is missing from the platform's answer or carries no right to read
 * and for the whole answer: loading, known or UNKNOWN (the question failed or
 * brought nothing usable). Unknown is never allowed — no door, no full view,
 * for an administrator neither. A session that ran out (401) is the login
 * path's business (Layout), not a state of the rights.
 *
 * Administrator: the service says so (`/claude/nav` → `can_edit`, the same rule
 * every changing address applies: the right to set up on every list of the
 * dashboard) AND the platform's own answer is known. One without the other is
 * no administrator.
 *
 * UX, NOT SECURITY: the platform and the service enforce every right on every
 * request. This only stops the page from offering what would be refused.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { REST_URL, restFetch } from '@/lib/origin';
import { routeHash } from '@/lib/host';
import { ENTITIES, type EntityKey } from '@/lib/journey/rules';
import { FLOW_ENTITIES } from '@/config/plan';

const APPGROUP_ID = '6b2b9f943ed1a3e85ca6fc14';

export type ListState = 'all' | 'own' | 'none';

export interface ListRights {
  state: ListState;
  /** may change ALL records of the list — what a flow and a create from the dashboard need
   *  ("only my own" is not enough: the platform refuses that create over REST) */
  edit: boolean;
}

export interface Rights {
  lists: Record<string, ListRights>;
  admin: boolean;
}

interface AppPermissions {
  app_config?: boolean;
  app_data_view?: boolean;
  app_data_edit?: boolean;
  app_mydata_view?: boolean;
  app_mydata_edit?: boolean;
}

export function listRights(p: AppPermissions | undefined | null): ListRights {
  if (!p) return { state: 'none', edit: false };
  if (p.app_data_view || p.app_data_edit) return { state: 'all', edit: Boolean(p.app_data_edit) };
  if (p.app_mydata_view || p.app_mydata_edit) return { state: 'own', edit: false };
  return { state: 'none', edit: false };
}

async function platformRights(): Promise<Record<string, ListRights> | null> {
  const res = await restFetch(`${REST_URL}/appgroups/${APPGROUP_ID}?with=apps/permissions`, {
    credentials: 'include', headers: { Accept: 'application/json' },
  });
  // The platform REFUSES the question (403) or does not know the application for this person (404):
  // that is an answer — no right on any list, the card „nicht freigegeben“ (C19, Denys 22.12.2026;
  // measured: a person without any right read „Die Plattform antwortet nicht“). Unknown stays what
  // really is unknown: a network error, 5xx, 429, a 200 without its lists. 401 is the login path.
  if (res.status === 403 || res.status === 404) {
    return Object.fromEntries((Object.keys(ENTITIES) as EntityKey[]).map(e => [e, listRights(null)]));
  }
  if (!res.ok) return null;
  const body = (await res.json()) as { apps?: Record<string, { permissions?: AppPermissions } | null> } | null;
  // an answer without its apps says nothing: unknown, never "no rights"
  if (!body || typeof body.apps !== 'object' || body.apps === null) return null;
  const out: Record<string, ListRights> = {};
  for (const [entity, info] of Object.entries(ENTITIES) as [EntityKey, { appId: string }][]) {
    out[entity] = listRights(body.apps[info.appId]?.permissions);
  }
  return out;
}

async function serviceSaysAdmin(): Promise<boolean> {
  try {
    const res = await fetch(`/claude/nav?appgroup_id=${encodeURIComponent(APPGROUP_ID)}`, {
      credentials: 'include', headers: { Accept: 'application/json' },
    });
    if (!res.ok) return false;
    return ((await res.json()) as { can_edit?: unknown } | null)?.can_edit === true;
  } catch {
    return false;
  }
}

let cached: Promise<Rights | null> | null = null;

/** The rights once per page load; null = unknown. */
export function loadRights(): Promise<Rights | null> {
  // a visitor of a public page is nobody the platform knows: no question, nothing allowed
  if (routeHash().startsWith('#/public')) return Promise.resolve(null);
  if (!cached) {
    cached = (async () => {
      try {
        const [lists, admin] = await Promise.all([platformRights(), serviceSaysAdmin()]);
        return lists ? { lists, admin } : null;
      } catch {
        return null;
      }
    })();
  }
  return cached;
}

/** „Erneut versuchen“: ask again; every mounted hook follows. */
const listeners = new Set<() => void>();
export function retryRights(): void {
  cached = null;
  listeners.forEach(fn => fn());
}

/** A flow is executable for this person: an administrator runs every flow;
 *  anybody else only a flow the plan knows, on every list it writes with the
 *  right to change all records. No plan (the flow is not in FLOW_ENTITIES):
 *  administrators only. */
export function mayRun(rights: Rights | null, slug: string): boolean {
  if (!rights) return false;
  if (rights.admin) return true;
  const writes = FLOW_ENTITIES[slug];
  return !!writes && writes.every(e => rights.lists[e]?.edit === true);
}

export interface Permissions {
  /** loading: not asked yet · unknown: the question failed · known */
  status: 'loading' | 'unknown' | 'known';
  /** true once the rights are known (false while loading or when unknown). */
  known: boolean;
  /** may open the doors that change the application */
  admin: boolean;
  stateOf: (entity: EntityKey | string) => ListState;
  /** any right to read (all or own) */
  canRead: (entity: EntityKey | string) => boolean;
  /** may change all records of the list */
  canWrite: (entity: EntityKey | string) => boolean;
  canRun: (slug: string) => boolean;
  /** the rights are known and give no list at all: nothing of the application is this person's */
  locked: boolean;
  retry: () => void;
}

type Loaded = { rights: Rights | null } | null;

/** The rights as a hook. While loading and when unknown nothing is allowed. */
export function usePermissions(): Permissions {
  const [loaded, setLoaded] = useState<Loaded>(null);
  useEffect(() => {
    let alive = true;
    const ask = () => {
      setLoaded(null);
      void loadRights().then(r => { if (alive) setLoaded({ rights: r }); });
    };
    ask();
    listeners.add(ask);
    return () => { alive = false; listeners.delete(ask); };
  }, []);
  const rights = loaded?.rights ?? null;
  return {
    status: loaded === null ? 'loading' : rights ? 'known' : 'unknown',
    known: rights !== null,
    admin: rights?.admin === true,
    stateOf: entity => rights?.lists[entity]?.state ?? 'none',
    canRead: entity => (rights?.lists[entity]?.state ?? 'none') !== 'none',
    canWrite: entity => rights?.lists[entity]?.edit === true,
    canRun: slug => mayRun(rights, slug),
    locked: rights !== null && !rights.admin && Object.values(rights.lists).every(l => l.state === 'none'),
    retry: retryRights,
  };
}

/** Draws its children for an administrator only — around a door that changes
 *  the application (a link into „Deine Anwendung“, „Anpassen“). Mount it only
 *  where a signed-in person is: it asks for the rights. */
export function AdminOnly({ children }: { children: ReactNode }): ReactNode {
  return usePermissions().admin ? children : null;
}
