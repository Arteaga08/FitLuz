// Set by the auth guards: `auth` by protect (full session), `challenge` by requireChallenge (login step).
declare global {
  namespace Express {
    interface Request {
      auth?: { userId: string };
      challenge?: { userId: string };
      // Set by portalProtect. The only source of the patient id on the patient side.
      portal?: { patientId: string; firstName: string; accessExpiresAt: Date };
    }
  }
}

export {};
