/** Full years between two calendar days (YYYY-MM-DD). */
const ageFrom = (birthDate: string, today: string): number => {
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years;
};

export { ageFrom };
