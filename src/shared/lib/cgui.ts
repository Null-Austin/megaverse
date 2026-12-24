
export interface ButtonLayout {
  position: UDim2;
  size: UDim2;
}

export function arrangeButtons(
  index: number,
  totalButtons: number,
): ButtonLayout {
  if (totalButtons <= 0) {
    return {
      position: UDim2.fromScale(0.5, 0.5),
      size: UDim2.fromScale(0.3, 0.3),
    };
  }

  const buttonScale = 0.05 * (totalButtons / 4);
  const buttonSize = 0.3 - buttonScale;

  const radius = 0.5;
  const angleIncrement = (math.pi * 2) / totalButtons;
  const angle = angleIncrement * index;

  const x = radius * (math.cos(angle) * 0.5) - buttonSize * 0.5;
  const y = radius * (math.sin(angle) * 0.5) - buttonSize * 0.5;

  return {
    position: UDim2.fromScale(x + 0.5, y + 0.5),
    size: UDim2.fromScale(buttonSize, buttonSize),
  };
}
