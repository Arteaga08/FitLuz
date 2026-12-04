const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_BYTES = 72; // bcrypt silently ignores everything past 72 bytes

// Returns every unmet rule, in plain Spanish. Empty list means the password is acceptable.
const getPasswordProblems = (password: string): string[] => {
  const problems: string[] = [];
  if ([...password].length < MIN_PASSWORD_LENGTH) {
    problems.push(`Debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
  }
  if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    problems.push(`Es demasiado larga: usa menos de ${MAX_PASSWORD_BYTES} caracteres (las letras con acento cuentan doble).`);
  }
  if (!/\p{Lu}/u.test(password)) problems.push('Debe incluir al menos una letra mayúscula.');
  if (!/[^\p{L}\p{N}\s]/u.test(password)) problems.push('Debe incluir al menos un símbolo, por ejemplo ! # $ %.');
  return problems;
};

export { getPasswordProblems, MAX_PASSWORD_BYTES, MIN_PASSWORD_LENGTH };
