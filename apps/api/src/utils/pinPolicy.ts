import { PORTAL_PIN_PATTERN } from '../config/portal';

// Six digits that are not all the same nor a straight run (123456, 654321).
const isAcceptablePin = (pin: string): boolean => {
  if (!PORTAL_PIN_PATTERN.test(pin)) return false;
  const steps = new Set([...pin].slice(1).map((digit, index) => Number(digit) - Number(pin[index])));
  const [step] = steps;
  return !(steps.size === 1 && step !== undefined && Math.abs(step) <= 1);
};

export { isAcceptablePin };
