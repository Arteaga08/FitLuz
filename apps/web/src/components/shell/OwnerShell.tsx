import type { ReactNode } from 'react';
import { RestoreSession } from '@/components/auth/RestoreSession';
import { getOwnerSession } from '@/lib/api/ownerSession';
import { brandCss } from '@/lib/brand/brandColors';
import { OwnerDock } from './OwnerDock';
import { OwnerHeader } from './OwnerHeader';

// The owner guard: nothing of the panel is rendered without a session the API accepts.
const OwnerShell = async ({ children }: { children: ReactNode }) => {
  const session = await getOwnerSession();
  if (session.status === 'signed-out') return <RestoreSession />;

  const { user, settings } = session;
  const css = brandCss(settings.primaryColor);

  return (
    <>
      {css && <style>{css}</style>}
      <OwnerHeader account={{ clinicName: settings.clinicName, email: user.email }} />
      <main id="content" className="mx-auto w-full max-w-[1200px] px-6 pt-4 pb-32">
        {children}
      </main>
      <OwnerDock />
    </>
  );
};

export { OwnerShell };
