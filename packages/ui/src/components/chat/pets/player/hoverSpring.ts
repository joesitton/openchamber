const HOVER_HEIGHT = 7;
const WATCH_HEIGHT = 5.5;
const STEPS = 4;

export const createHoverSpring = () => {
  let height = 0;
  let speed = 0;
  let elapsed = 0;
  let isHovered = false;
  let isWatching = false;

  const drifts = () => isHovered && !isWatching;
  const goal = (): number => {
    if (isWatching) return WATCH_HEIGHT;
    if (!isHovered) return 0;
    return HOVER_HEIGHT + 1.2 * Math.min(1, elapsed / 1.2) * Math.sin(elapsed * 2.1);
  };
  return {
    set: (hovered: boolean, watching: boolean): void => {
      if (hovered !== isHovered || watching !== isWatching) elapsed = 0;
      isHovered = hovered;
      isWatching = watching;
    },
    advance: (seconds: number): number => {
      elapsed += seconds;
      const [stiffness, damping] = isWatching ? [90, 19] : isHovered ? [150, 16] : [300, 21];
      for (let step = 0; step < STEPS; step += 1) {
        speed += (((goal() - height) * stiffness - speed * damping) * seconds) / STEPS;
        height += (speed * seconds) / STEPS;
      }
      return Math.max(0, height);
    },
    isCalm: (): boolean => !drifts() && Math.abs(goal() - height) < 0.02 && Math.abs(speed) < 0.5,
  };
};
