import { useReducedMotion } from 'motion/react';

export function useReducedMotionSafe() {
  const reduced = useReducedMotion();
  return Boolean(reduced);
}
