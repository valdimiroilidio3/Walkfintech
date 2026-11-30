"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

interface WalkLandingRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

/**
 * Subtle viewport reveal used on landing sections.
 * Disables movement immediately when `prefers-reduced-motion` is enabled.
 */
export function WalkLandingReveal({
  children,
  className,
  delay = 0,
}: WalkLandingRevealProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
