import type { Transition, Variants } from 'framer-motion';

// Single shared easing curve for consistent feel across every screen
export const OC_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const OC_PAGE_TRANSITION: Transition = {
  duration: 0.2,
  ease: OC_EASE,
};

export const OC_SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 32,
  mass: 0.7,
};

// Lightweight GPU-only page transition (opacity + translateY)
export const PAGE_VARIANTS: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: OC_PAGE_TRANSITION },
  exit: { opacity: 0, y: -6, transition: { duration: 0.13, ease: OC_EASE } },
};

// Subtle press feedback reused on tactile buttons & toggles
export const TAP_SCALE = { scale: 0.97 };
export const TAP_SCALE_SUBTLE = { scale: 0.985 };
