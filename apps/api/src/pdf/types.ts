import type { Logo } from '../integrations/logo/fetchLogo';

// The practitioner's identity on every document. `color` is always a #rrggbb value.
type Branding = { clinicName: string; color: string; logo: Logo | null };

export type { Branding };
