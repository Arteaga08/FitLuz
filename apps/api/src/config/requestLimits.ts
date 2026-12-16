// The sanitizers walk the body recursively: without a cap, a few KB of nesting exhaust the stack (500).
// The deepest real body (a plan) stays under 10 levels.
const MAX_BODY_DEPTH = 32;
const BODY_TOO_DEEP_MESSAGE = 'La petición no tiene un formato válido.';

export { BODY_TOO_DEEP_MESSAGE, MAX_BODY_DEPTH };
