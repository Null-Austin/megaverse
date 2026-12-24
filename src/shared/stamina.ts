let staminaPercentage = 100;

export function setStaminaPercentage(value: number) {
  staminaPercentage = math.clamp(value, 0, 100);
}

export function getStaminaPercentage() {
  return staminaPercentage;
}