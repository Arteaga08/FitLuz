// Body mass index: kg / m², one decimal. Always computed on the server, never taken from the client.
const computeBmi = (weightKg: number, heightCm: number): number => {
  if (!Number.isFinite(weightKg) || !Number.isFinite(heightCm) || weightKg <= 0 || heightCm <= 0) {
    throw new RangeError('Weight and height must be positive finite numbers');
  }
  const meters = heightCm / 100;
  return Math.round((weightKg / (meters * meters)) * 10) / 10;
};

export { computeBmi };
