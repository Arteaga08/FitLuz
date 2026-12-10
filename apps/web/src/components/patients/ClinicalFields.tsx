import { TextArea } from '@/components/ui/TextArea';
import { messages } from '@/lib/messages/es-MX';
import { CLINICAL_LIMITS, type ClinicalField, type PatientFormErrors, type PatientFormValues } from '@/lib/patients/patientForm';

type ClinicalFieldsProps = {
  values: PatientFormValues;
  errors: PatientFormErrors;
  onChange: (field: ClinicalField, value: string) => void;
};

const ClinicalFields = ({ values, errors, onChange }: ClinicalFieldsProps) => (
  <fieldset className="flex flex-col gap-3">
    <legend className="mb-3 text-lg font-semibold">{messages.patientForm.clinical}</legend>
    {(Object.keys(CLINICAL_LIMITS) as ClinicalField[]).map((field) => (
      <TextArea
        key={field}
        label={messages.patientForm[field]}
        rows={field === 'notes' ? 4 : 2}
        maxLength={CLINICAL_LIMITS[field]}
        value={values[field]}
        error={errors[field]}
        onChange={(event) => onChange(field, event.target.value)}
      />
    ))}
  </fieldset>
);

export { ClinicalFields };
