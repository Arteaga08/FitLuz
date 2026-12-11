import { Document, Page } from '@react-pdf/renderer';
import type { PatientPlanView } from '../../services/pdfViewModels/patientPlanView';
import { DietSection } from '../components/DietSection';
import { PageFooter } from '../components/PageFooter';
import { PatientHeader } from '../components/PatientHeader';
import { ProgressSection } from '../components/ProgressSection';
import { RoutineSection } from '../components/RoutineSection';
import { SectionBand } from '../components/SectionBand';
import { page, px } from '../theme';
import type { Branding } from '../types';

// Letter: the consultation upright, then the two weekly calendars sideways. An empty section has no page.
const PatientPlanDocument = ({ view, branding }: { view: PatientPlanView; branding: Branding }) => {
  const calendarPage = { ...page, paddingTop: px(24) };
  // A week of dishes and foods needs the height: shorter band and less room for the footer.
  const dietPage = { ...calendarPage, paddingBottom: px(36) };
  const calories = view.progress?.dailyCalories ? `${view.progress.dailyCalories} kcal al día` : '';

  return (
    <Document title="Plan">
      <Page size="LETTER" style={page}>
        <PatientHeader
          branding={branding}
          patientName={view.patientName}
          planTitle={view.planTitle}
          range={view.range}
          facts={view.facts}
        />
        <ProgressSection progress={view.progress} />
        <PageFooter generatedOn={view.generatedOn} dateOnly />
      </Page>
      {view.diet ? (
        <Page size="LETTER" orientation="landscape" style={dietPage}>
          <SectionBand
            compact
            branding={branding}
            title="Tu dieta de la semana"
            subtitle={[view.patientName, calories, view.range].filter(Boolean).join(' · ')}
          />
          <DietSection diet={view.diet} />
          <PageFooter generatedOn={view.generatedOn} inset={36} dateOnly />
        </Page>
      ) : null}
      {view.routine ? (
        <Page size="LETTER" orientation="landscape" style={calendarPage}>
          <SectionBand
            branding={branding}
            title="Tu rutina de la semana"
            subtitle={`${view.patientName} · ${view.planTitle} · series × repeticiones`}
          />
          <RoutineSection routine={view.routine} />
          <PageFooter generatedOn={view.generatedOn} inset={36} dateOnly />
        </Page>
      ) : null}
    </Document>
  );
};

export { PatientPlanDocument };
