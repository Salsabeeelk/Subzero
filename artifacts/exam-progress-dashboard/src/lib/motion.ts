import type { Transition, Variants } from 'framer-motion';

/** Crisp exponential settle — zero bounce, feels engineered and calm. */
export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

/** Balanced transition curve for fades and subtle surface shifts. */
export const EASE_STANDARD = [0.4, 0, 0.2, 1] as const;

/** Snappy, damped spring for sliding hover highlights & active tab pills. */
export const SPRING_SLIDE: Transition = {
  type: 'spring',
  stiffness: 500,
  damping: 38,
  mass: 0.72,
};

/** Slightly softer spring for dropdown pop-downs and modals. */
export const SPRING_POPOVER: Transition = {
  type: 'spring',
  stiffness: 440,
  damping: 32,
  mass: 0.65,
};

/** Tight spring for micro-interactions (checkmarks, button press). */
export const SPRING_TACTILE: Transition = {
  type: 'spring',
  stiffness: 560,
  damping: 32,
  mass: 0.55,
};

/** Standard page transition used across top-level routes. */
export const pageVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: EASE_OUT_EXPO },
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.16, ease: EASE_STANDARD },
  },
};

/** Gentle vertical stagger container for dashboard sections. */
export const staggerContainer: Variants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
};

/** Single item reveal inside a staggerContainer. */
export const staggerItem: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.32, ease: EASE_OUT_EXPO },
  },
};
