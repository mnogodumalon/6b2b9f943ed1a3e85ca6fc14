/**
 * Testeintrag in Bearbeitung nehmen — 3-Schritt-Wizard.
 * Steps: 1) Offenen Testeintrag auswählen → 2) Priorität prüfen und ändern → 3) Prüfen & auf „In Bearbeitung“ setzen.
 * Reads: testeintraege. Writes: testeintraege (update: prioritaet, status=in_bearbeitung).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldLookup, fieldDate } from '@/lib/journey';
import { useTesteintragBearbeitenFlow } from '@/lib/journey/flows/TesteintragBearbeiten';
import { tx } from '@/i18n';

export default function TesteintragBearbeitenPage() {
  const [step, setStep] = useState(1);
  const flow = useTesteintragBearbeitenFlow({
    steps: { testeintraege: 1, prioritaet: 2 },
    items: {
      testeintraege: r => ({
        id: r.id,
        title: fieldText(r, 'titel'),
        subtitle: [fieldLookup(r, 'prioritaet')?.label, fieldDate(r, 'testdatum')].filter(Boolean).join(' · '),
      }),
    },
  });

  const picked = flow.targets.testeintraege.record;
  const pickedTitle = picked ? fieldText(picked, 'titel') : '';

  return (
    <IntentWizardShell
      title={tx('Testeintrag in Bearbeitung nehmen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Wähle einen offenen Testeintrag und setze ihn auf „In Bearbeitung“.'),
        needs: [tx('Den Titel des Testeintrags')],
      }}
    >
      <WizardStep label={tx('Testeintrag')} description={tx('Welchen offenen Testeintrag möchtest du bearbeiten?')}>
        <EntitySelectStep
          {...flow.picks.testeintraege.select}
          {...flow.pick('testeintraege')}
          searchPlaceholder={tx('Titel suchen …')}
          emptyText={tx('Es gibt keinen offenen Testeintrag.')}
        />
      </WizardStep>
      <WizardStep label={tx('Priorität')} description={tx('Prüfe die Priorität und ändere sie bei Bedarf.')}>
        <div className="space-y-4">
          {pickedTitle && (
            <p className="text-sm text-muted-foreground">{tx`Testeintrag: ${pickedTitle}`}</p>
          )}
          <Bound form={flow.forms.testeintraege} name="prioritaet" />
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Prüfen')}
          />
        </div>
      </WizardStep>
      <WizardStep label={tx('Prüfen')} description={tx('Der Status wird auf „In Bearbeitung“ gesetzt.')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'status', label: tx('Neuer Status'), value: tx('In Bearbeitung') }]}
            whatHappensNext={tx('Der Testeintrag erscheint danach als „In Bearbeitung“.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          next={[
            { label: tx('Testeintrag abschließen'), href: '#/intents/testeintrag-abschliessen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
