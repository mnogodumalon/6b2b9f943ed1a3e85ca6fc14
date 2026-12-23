/**
 * Testeintrag abschließen — 3-Schritt-Wizard.
 * Steps: 1) Testeintrag in Bearbeitung wählen → 2) Bestätigung setzen → 3) Prüfen & Status auf „Erledigt“ setzen.
 * Reads: testeintraege. Writes: testeintraege (update: bestaetigt, status=erledigt).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldLookup } from '@/lib/journey';
import { useTesteintragAbschliessenFlow } from '@/lib/journey/flows/TesteintragAbschliessen';
import { tx } from '@/i18n';

export default function TesteintragAbschliessenPage() {
  const [step, setStep] = useState(1);
  const flow = useTesteintragAbschliessenFlow({
    steps: { testeintraege: 1, bestaetigt: 2 },
    items: {
      testeintraege: r => ({
        id: r.id,
        title: fieldText(r, 'titel'),
        subtitle: fieldLookup(r, 'prioritaet')?.label,
      }),
    },
  });

  return (
    <IntentWizardShell
      title={tx('Testeintrag abschließen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Einen Testeintrag in Bearbeitung bestätigen und auf „Erledigt“ setzen.'),
        needs: [tx('Einen Testeintrag, der gerade in Bearbeitung ist')],
      }}
    >
      <WizardStep label={tx('Testeintrag')} description={tx('Welchen Testeintrag in Bearbeitung möchtest du abschließen?')}>
        <EntitySelectStep
          {...flow.picks.testeintraege.select}
          {...flow.pick('testeintraege')}
          searchPlaceholder={tx('Titel suchen …')}
          emptyText={tx('Kein Testeintrag ist gerade in Bearbeitung.')}
        />
      </WizardStep>

      <WizardStep
        label={tx('Bestätigung')}
        description={tx('Bestätige, dass der Testeintrag fertig bearbeitet ist.')}
        needs={['testeintraege']}
      >
        <div className="space-y-4">
          <Bound form={flow.forms.testeintraege} name="bestaetigt" />
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Prüfen')}
          />
        </div>
      </WizardStep>

      <WizardStep label={tx('Status „Erledigt“')} needs={['testeintraege']}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'status', label: tx('Neuer Status'), value: tx('Erledigt') }]}
            whatHappensNext={tx('Der Testeintrag wird bestätigt und auf „Erledigt“ gesetzt.')}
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
            { label: tx('Testeintrag erfassen'), href: '#/intents/testeintrag-erfassen' },
            { label: tx('Testeintrag in Bearbeitung nehmen'), href: '#/intents/testeintrag-bearbeiten' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
