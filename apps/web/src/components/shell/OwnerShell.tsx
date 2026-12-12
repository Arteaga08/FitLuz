import { Suspense, type ReactNode } from 'react';
import { AgendaProvider } from '@/components/agenda/AgendaProvider';
import { RestoreSession } from '@/components/auth/RestoreSession';
import { PatientsProvider } from '@/components/patients/PatientsProvider';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { getOwnerSession } from '@/lib/api/ownerSession';
import { brandCss } from '@/lib/brand/brandColors';
import { HeaderSubtitleProvider } from './headerSubtitle';
import { OwnerDock } from './OwnerDock';
import { OwnerHeader } from './OwnerHeader';

// The owner guard: nothing of the panel is rendered without a session the API accepts.
const OwnerShell = async ({ children }: { children: ReactNode }) => {
  const session = await getOwnerSession();
  if (session.status === 'signed-out') return <RestoreSession />;

  const { user, settings } = session;
  const css = brandCss(settings.primaryColor);

  return (
    <ToastProvider>
      {css && <style>{css}</style>}
      {/* The theme is read from here by app/tokens.css, so it paints on the server and the dialog can preview it. */}
      <span hidden data-owner-theme={settings.theme} />
      <HeaderSubtitleProvider>
        <Suspense>
          <AgendaProvider>
            <PatientsProvider>
              <OwnerHeader account={{ clinicName: settings.clinicName, email: user.email, twoFactorEnabled: user.twoFactorEnabled }} />
              <main id="content" className="mx-auto w-full max-w-[1200px] px-6 pt-4 pb-32">
                {children}
              </main>
              <OwnerDock />
            </PatientsProvider>
          </AgendaProvider>
        </Suspense>
      </HeaderSubtitleProvider>
    </ToastProvider>
  );
};

export { OwnerShell };
