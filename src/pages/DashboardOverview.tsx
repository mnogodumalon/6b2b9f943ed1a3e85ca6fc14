import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { IconPlus, IconFlag, IconCircleCheck } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { flowActionFor } from '@/config/plan';
import type { Testeintraege } from '@/types/app';
import { LOOKUP_OPTIONS } from '@/types/app';
import { lookupKey, formatDate } from '@/lib/formatters';
import { tx, appLabel } from '@/i18n';
import { useClock, gruss, namen, undoToast } from '@/lib/polish';
import { Button } from '@/components/ui/button';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { KanbanWidget, type KanbanCard, type KanbanColumn, type KanbanTone } from '@/components/widgets/KanbanWidget';

const PRIO_RANK: Record<string, number> = { hoch: 0, mittel: 1, niedrig: 2 };
const rank = (r: Testeintraege) => PRIO_RANK[lookupKey(r.fields.prioritaet) ?? ''] ?? 3;

function toneFor(r: Testeintraege): KanbanTone {
  if (lookupKey(r.fields.status) === 'erledigt') return 'success';
  const p = lookupKey(r.fields.prioritaet);
  if (p === 'hoch') return 'destructive';
  if (p === 'mittel') return 'warning';
  return 'default';
}

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { testeintraege } = data;
  const crud = useEntityCrud(data, {
    footer: top => {
      if (top.type !== 'testeintraege') return undefined;
      const go = nextStep(top.record);
      return go ? { label: go.label, onClick: go.onClick } : undefined;
    },
  });
  const clock = useClock();
  const [filter, setFilter] = useState<'all' | 'hoch' | 'unbestaetigt'>('all');

  function nextStep(r: Testeintraege): { label: string; onClick: () => void } | null {
    const s = lookupKey(r.fields.status);
    if (s === 'erledigt') return null;
    if (s === 'in_bearbeitung') {
      const go = flowActionFor('testeintraege', 'status', r.record_id, 'erledigt');
      return go ? { label: tx('Abschließen'), onClick: go } : null;
    }
    const go = flowActionFor('testeintraege', 'status', r.record_id, 'in_bearbeitung');
    return go ? { label: tx('In Bearbeitung nehmen'), onClick: go } : null;
  }

  const columns = useMemo<KanbanColumn[]>(
    () => (LOOKUP_OPTIONS['testeintraege']?.['status'] ?? []).map(o => ({ key: o.key, label: o.label })),
    [],
  );

  const active = testeintraege.filter(r => lookupKey(r.fields.status) !== 'erledigt');
  const highOpen = active.filter(r => lookupKey(r.fields.prioritaet) === 'hoch');
  const unconfirmed = active.filter(r => !r.fields.bestaetigt);

  const shown = filter === 'hoch' ? highOpen : filter === 'unbestaetigt' ? unconfirmed : testeintraege;
  const cards: KanbanCard[] = [...shown]
    .sort((a, b) => rank(a) - rank(b))
    .map(r => ({
      id: `testeintrag:${r.record_id}`,
      column: lookupKey(r.fields.status) ?? columns[0]?.key ?? '',
      title: r.fields.titel ?? tx('Ohne Titel'),
      subtitle: [r.fields.prioritaet?.label, r.fields.testdatum ? formatDate(r.fields.testdatum) : null]
        .filter(Boolean)
        .join(' · '),
      tone: toneFor(r),
    }));

  const byId = (id: string) => testeintraege.find(r => r.record_id === id.split(':')[1]);
  const open = (id: string) => {
    const r = byId(id);
    if (r) crud.testeintraege.openDetail(r);
  };

  const toItems = (list: Testeintraege[]) =>
    [...list]
      .sort((a, b) => rank(a) - rank(b))
      .map(r => {
        const step = nextStep(r);
        return {
          id: r.record_id,
          title: r.fields.titel ?? tx('Ohne Titel'),
          secondLine: (
            <>
              <span className={lookupKey(r.fields.prioritaet) === 'hoch' ? 'font-medium text-destructive' : 'font-medium'}>
                {r.fields.prioritaet?.label ?? '—'}
              </span>
              <span className="text-muted-foreground"> · {r.fields.status?.label ?? '—'}</span>
            </>
          ),
          action: step ? { label: step.label, onClick: step.onClick } : undefined,
        };
      });
  const clickItem = (id: string) => {
    const r = testeintraege.find(x => x.record_id === id);
    if (r) crud.testeintraege.openDetail(r);
  };

  const topNames = namen(highOpen.map(r => r.fields.titel ?? ''));
  const context =
    highOpen.length > 0
      ? tx`${topNames} hat hohe Priorität und wartet auf dich.`
      : active.length > 0
        ? tx`Keine dringenden Einträge — ${namen(active.map(r => r.fields.titel ?? ''))} laufen noch.`
        : tx`Alles erledigt — Zeit für einen neuen Testeintrag.`;

  const nextOpen = [...active].sort((a, b) => rank(a) - rank(b))[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">{gruss(clock)}</h1>
          <p className="text-sm text-muted-foreground">{context}</p>
          <p className="text-xs text-muted-foreground">{format(clock, 'dd.MM.yyyy')}</p>
        </div>
        {crud.testeintraege.canWrite && (
          <Button onClick={() => crud.testeintraege.openCreate({ status: 'offen' })}>
            <IconPlus size={16} className="shrink-0" />
            <span>{tx('Neuer Eintrag')}</span>
          </Button>
        )}
      </div>

      <DashboardGrid
        variant="wide"
        kpis={
          <StatStrip>
            <StatStripItem
              title={tx('Hohe Priorität offen')}
              value={highOpen.length}
              icon={<IconFlag size={16} className="text-muted-foreground" />}
              tone={highOpen.length > 0 ? 'warning' : 'default'}
              onClick={() => setFilter(f => (f === 'hoch' ? 'all' : 'hoch'))}
              active={filter === 'hoch'}
            />
            <StatStripItem
              title={tx('Nicht bestätigt')}
              value={unconfirmed.length}
              icon={<IconCircleCheck size={16} className="text-muted-foreground" />}
              onClick={() => setFilter(f => (f === 'unbestaetigt' ? 'all' : 'unbestaetigt'))}
              active={filter === 'unbestaetigt'}
            />
          </StatStrip>
        }
        primary={
          <KanbanWidget
            cards={cards}
            columns={columns}
            defaultCollapsed={['erledigt']}
            onCardClick={card => open(card.id)}
            onCardMove={(cardId, col) => {
              const r = byId(cardId);
              if (!r || lookupKey(r.fields.status) === col) return;
              const go = flowActionFor('testeintraege', 'status', r.record_id, col);
              if (go) {
                go();
                undoToast(tx`${r.fields.titel ?? ''} — Status wird geändert`);
                return;
              }
              return tx('Status bitte im Eintrag ändern');
            }}
            onAddCard={col => crud.testeintraege.openCreate({ status: col })}
          />
        }
        aside={
          <>
            <WorkList
              title={tx('Hohe Priorität zuerst')}
              items={toItems(active).slice(0, 8)}
              onItemClick={clickItem}
              empty={{
                text: tx('Nichts offen — alles erledigt.'),
                action: crud.testeintraege.canWrite
                  ? { label: tx('Neuer Eintrag'), onClick: () => crud.testeintraege.openCreate({ status: 'offen' }) }
                  : undefined,
              }}
            />
            <WorkList
              title={tx('Noch nicht bestätigt')}
              items={toItems(unconfirmed).slice(0, 8)}
              onItemClick={clickItem}
              empty={{
                text: nextOpen
                  ? tx`Alles bestätigt — nächster Eintrag: ${nextOpen.fields.titel ?? ''}`
                  : tx('Alles bestätigt.'),
              }}
            />
          </>
        }
      />
      {crud.surfaces}
    </div>
  );
}
