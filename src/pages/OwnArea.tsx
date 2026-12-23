import { useCallback, useEffect, useState, type MouseEvent } from 'react';
import { EMBEDDED, goTo } from '@/lib/host';
import { IconChevronRight, IconExternalLink, IconPlus } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { INTENTS } from '@/config/intents';
import { DISPLAY_FIELDS, ENTITIES, FIELD_RULES, displayNameOf, displayPart, entityLabel, labelOf, type EntityKey } from '@/lib/journey/rules';
import type { JourneyRecord } from '@/lib/journey/port';
import { usePermissions } from '@/lib/permissions';
import { servicePort } from '@/services/journeyPort';
import { formatDateTime } from '@/lib/formatters';
import { locale, t } from '@/i18n';

const APPGROUP_ID = '6b2b9f943ed1a3e85ca6fc14';

/**
 * „Dein Bereich“ — the start page of somebody who does not read every list
 * (rights stage 1, package C). The honest version: one sentence about what the
 * person sees here, per list with a right the way to the platform, the own
 * records of a list read-only, and the flows the person may run.
 *
 * The dashboard writes NOTHING for these roles and reads no single record
 * (the platform refuses both for „own records only“, measured 22.12.2026):
 * one list call per list, creating and opening a record happen in the
 * platform's own form.
 */
const platformApp = (entity: EntityKey) => `/app/${APPGROUP_ID}/datenverwaltung/${ENTITIES[entity].appId}`;
const platformList = (entity: EntityKey) => `${platformApp(entity)}?template=la_list_page`;
const platformNew = (entity: EntityKey) => `${platformApp(entity)}?template=la_detail_new_page`;
const platformRecord = (entity: EntityKey, id: string) => `${platformApp(entity)}/${id}?template=la_detail_display_page`;

/** A plain click on a link to the platform: inside the app shell the shell is asked to go there
 *  (no full reload when it takes the address), on the dashboard's own page it is a normal link. */
function toPlatform(e: MouseEvent<HTMLAnchorElement>): void {
  if (!EMBEDDED || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  goTo(e.currentTarget.getAttribute('href') ?? '');
}

const MAX_DETAILS = 3;

/** A record as a title and a few readable values — a reference without a name, a bare id or an address is left out, never shown. */
function readable(entity: EntityKey, rec: JourneyRecord): { title: string; details: Array<{ label: string; value: string }> } {
  const named = new Set(DISPLAY_FIELDS[entity] ?? []);
  const title = displayNameOf(entity, rec.fields);
  const details: Array<{ label: string; value: string }> = [];
  for (const key of Object.keys(FIELD_RULES[entity] ?? {})) {
    if (details.length >= MAX_DETAILS) break;
    if (named.has(key)) continue;
    const value = displayPart(rec.fields[key]);
    if (value && value !== title) details.push({ label: labelOf(entity, key), value });
  }
  return { title: title || (rec.createdAt ? formatDateTime(rec.createdAt) : '') || t('v_record_unnamed'), details };
}

type Own = { state: 'loading' } | { state: 'failed' } | { state: 'ready'; records: JourneyRecord[] };

function OwnRecords({ entity }: { entity: EntityKey }) {
  const [own, setOwn] = useState<Own>({ state: 'loading' });
  const load = useCallback(() => {
    servicePort.list(entity)
      .then(records => setOwn({ state: 'ready', records }))
      .catch(() => setOwn(prev => (prev.state === 'ready' ? prev : { state: 'failed' })));
  }, [entity]);
  useEffect(() => {
    load();
    // back from the platform's form (another tab, or the same one from the page cache): read again
    const again = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', again);
    window.addEventListener('pageshow', again);
    return () => {
      document.removeEventListener('visibilitychange', again);
      window.removeEventListener('pageshow', again);
    };
  }, [load]);

  const create = (
    <Button variant="outline" size="sm" asChild>
      <a href={platformNew(entity)} onClick={toPlatform} data-own-new={entity}><IconPlus size={14} className="mr-1" aria-hidden="true" />{t('own_new')}</a>
    </Button>
  );
  return (
    <section className="rounded-[27px] bg-card shadow-lg overflow-hidden" data-own-list={entity}>
      <header className="flex items-center justify-between gap-3 px-6 py-4 border-b border-border">
        <h2 className="font-semibold text-foreground">{entityLabel(entity)}</h2>
        {create}
      </header>
      {own.state === 'loading' && (
        <div className="px-6 py-4 space-y-2"><Skeleton className="h-5 w-2/3" /><Skeleton className="h-5 w-1/2" /></div>
      )}
      {own.state === 'failed' && (
        <div className="px-6 py-6 flex flex-wrap items-center gap-3 text-sm text-muted-foreground" role="alert">
          <span>{t('own_failed')}</span>
          <Button variant="outline" size="sm" onClick={load}>{t('retry')}</Button>
        </div>
      )}
      {own.state === 'ready' && own.records.length === 0 && (
        <p className="px-6 py-6 text-sm text-muted-foreground" data-own-empty="">{t('own_empty')}</p>
      )}
      {own.state === 'ready' && own.records.length > 0 && (
        <ul className="divide-y divide-border">
          {own.records.map(rec => {
            const { title, details } = readable(entity, rec);
            return (
              <li key={rec.id}>
                <a href={platformRecord(entity, rec.id)} onClick={toPlatform} className="flex items-center gap-3 px-6 py-3 hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40" data-own-record={rec.id}>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-foreground truncate">{title}</span>
                    {details.length > 0 && (
                      <span className="block text-xs text-muted-foreground truncate">
                        {details.map(d => `${d.label}: ${d.value}`).join(' · ')}
                      </span>
                    )}
                  </span>
                  <IconChevronRight size={16} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function textOf(v: string | { de?: string; en?: string; cs?: string } | undefined): string {
  if (!v) return '';
  if (typeof v === 'string') return v;
  return (v as Record<string, string | undefined>)[locale] ?? v.de ?? v.en ?? v.cs ?? '';
}

export default function OwnArea() {
  const perms = usePermissions();
  const entities = Object.keys(ENTITIES) as EntityKey[];
  const own = entities.filter(e => perms.stateOf(e) === 'own');
  const all = entities.filter(e => perms.stateOf(e) === 'all');
  const flows = INTENTS.filter(i => perms.canRun(i.path.replace(/^\/intents\//, '')));

  return (
    <div className="max-w-3xl mx-auto space-y-6" data-own-area="">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t('own_title')}</h1>
        <p className="text-sm text-muted-foreground">{t('own_intro')}</p>
      </header>

      {own.map(entity => <OwnRecords key={entity} entity={entity} />)}

      {all.length > 0 && (
        <section className="rounded-[27px] bg-card shadow-lg overflow-hidden" data-own-platform="">
          <h2 className="px-6 py-4 font-semibold text-foreground border-b border-border">{t('own_lists_title')}</h2>
          <ul className="divide-y divide-border">
            {all.map(entity => (
              <li key={entity}>
                <a href={platformList(entity)} onClick={toPlatform} className="flex items-center justify-between gap-3 px-6 py-3 text-sm font-medium hover:bg-secondary/60" data-own-platform-list={entity}>
                  {entityLabel(entity)}
                  <IconExternalLink size={16} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {flows.length > 0 && (
        <section className="rounded-[27px] bg-card shadow-lg overflow-hidden" data-own-flows="">
          <h2 className="px-6 py-4 font-semibold text-foreground border-b border-border">{t('own_flows_title')}</h2>
          <ul className="divide-y divide-border">
            {flows.map(flow => (
              <li key={flow.path}>
                <a href={`#${flow.path}`} className="flex items-center justify-between gap-3 px-6 py-3 text-sm font-medium hover:bg-secondary/60">
                  {textOf(flow.label)}
                  <IconChevronRight size={16} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
