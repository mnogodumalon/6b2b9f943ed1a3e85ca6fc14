/**
 * Testeintrag erfassen — 4-Schritt-Wizard.
 * Steps: 1) Titel und Beschreibung → 2) E-Mail, Datum, Anzahl → 3) Priorität → 4) Prüfen & speichern.
 * Reads: —. Writes: testeintraege (Status wird vom Ablauf gesetzt: offen bzw. in Bearbeitung).
 * Composes: IntentWizardShell, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { useTesteintragErfassenFlow } from '@/lib/journey/flows/TesteintragErfassen';
import { tx } from '@/i18n';

export default function TesteintragErfassenPage() {
  const [step, setStep] = useState(1);
  const flow = useTesteintragErfassenFlow({
    steps: { titel: 1, beschreibung: 1, kontakt_email: 2, testdatum: 2, anzahl: 2, prioritaet: 3 },
  });

  return (
    <IntentWizardShell
      title={tx('Testeintrag erfassen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{ description: tx('Einen neuen Testeintrag mit allen Angaben anlegen.'), needs: [tx('Einen Titel')] }}
    >
      <WizardStep label={tx('Titel')} description={tx('Gib dem Eintrag einen Titel und beschreibe ihn kurz.')}>
        <div className="space-y-4">
          <Bound form={flow.forms.testeintraege} name="titel" />
          <Bound form={flow.forms.testeintraege} name="beschreibung" rows={4} />
          <StepNav hideBack onNext={() => flow.validateStep(1)} nextStepLabel={tx('Kontakt und Zahlen')} />
        </div>
      </WizardStep>
      <WizardStep label={tx('Details')} description={tx('Trage E-Mail-Adresse, Datum und Anzahl ein.')}>
        <div className="space-y-4">
          <Bound form={flow.forms.testeintraege} name="kontakt_email" />
          <Bound form={flow.forms.testeintraege} name="testdatum" />
          <Bound form={flow.forms.testeintraege} name="anzahl" />
          <StepNav onBack={() => setStep(1)} onNext={() => flow.validateStep(2)} nextStepLabel={tx('Priorität')} />
        </div>
      </WizardStep>
      <WizardStep label={tx('Priorität')} description={tx('Wie wichtig ist der Eintrag?')}>
        <div className="space-y-4">
          <Bound form={flow.forms.testeintraege} name="prioritaet" />
          <StepNav onBack={() => setStep(2)} onNext={() => flow.validateStep(3)} nextStepLabel={tx('Prüfen')} />
        </div>
      </WizardStep>
      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            variants={flow.actions}
            items={[{ key: 'status', label: tx('Status'), value: tx('Offen') }]}
            whatHappensNext={tx('Der Testeintrag startet als „Offen“ — oder direkt in Bearbeitung, wenn du das wählst.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[
            { label: tx('Testeintrag in Bearbeitung nehmen'), href: '#/intents/testeintrag-bearbeiten' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
