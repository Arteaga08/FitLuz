// Search and uniqueness key: lowercase, no accents, single spaces. Never shown to users.
const normalizeText = (input: string): string =>
  input.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');

export { normalizeText };
