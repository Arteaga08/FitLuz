// Set by the auth guards: `auth` by protect (full session), `challenge` by requireChallenge (login step).
declare global {
  namespace Express {
    interface Request {
      auth?: { userId: string };
      challenge?: { userId: string };
    }
  }
}

export {};
