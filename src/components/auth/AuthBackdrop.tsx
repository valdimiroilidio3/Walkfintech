"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

const SUBTLE_PARTICLES = [
  { id: "p1", top: "14%", left: "12%", size: 4, duration: 9, delay: 0 },
  { id: "p2", top: "26%", left: "84%", size: 3, duration: 11, delay: 1.4 },
  { id: "p3", top: "68%", left: "18%", size: 3, duration: 10, delay: 2.2 },
  { id: "p4", top: "78%", left: "78%", size: 4, duration: 12, delay: 0.8 },
  { id: "p5", top: "44%", left: "90%", size: 2.5, duration: 8.5, delay: 1.8 },
];

export function AuthBackdrop() {
  const prefersReducedMotion = useReducedMotion();
  const [pointerOffset, setPointerOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (prefersReducedMotion || typeof window === "undefined") return;
    // Only enable subtle pointer halo on desktop fine pointers to protect mobile performance
    const finePointer = window.matchMedia?.("(pointer: fine)").matches;
    if (!finePointer) return;

    let rafId = 0;
    const onPointerMove = (e: PointerEvent) => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const nx = (e.clientX / window.innerWidth - 0.5) * 32;
        const ny = (e.clientY / window.innerHeight - 0.5) * 24;
        setPointerOffset({ x: nx, y: ny });
      });
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, [prefersReducedMotion]);

  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#07130F]"
      aria-hidden="true"
    >
      {/* Layered deep forest base gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(155deg, #07130F 0%, #091E17 44%, #003328 100%)",
        }}
      />

      {/* Slowly drifting upper-left forest & emerald glow */}
      <motion.div
        className="absolute -top-32 -left-24 h-[440px] w-[440px] rounded-full opacity-35 blur-3xl will-change-transform"
        style={{
          background:
            "radial-gradient(circle, rgba(0,133,66,0.55) 0%, rgba(0,51,40,0.18) 52%, transparent 74%)",
        }}
        animate={
          prefersReducedMotion
            ? undefined
            : {
                x: [0, 26, -12, 0],
                y: [0, 18, -10, 0],
                scale: [1, 1.06, 0.98, 1],
              }
        }
        transition={{
          duration: 18,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Interactive subtle luminous accent halo (#21F58A used sparingly) */}
      <motion.div
        className="absolute top-1/3 right-[-12%] h-[420px] w-[420px] rounded-full opacity-25 blur-3xl will-change-transform"
        style={{
          background:
            "radial-gradient(circle, rgba(33,245,138,0.38) 0%, rgba(0,133,66,0.16) 45%, transparent 72%)",
        }}
        animate={
          prefersReducedMotion
            ? undefined
            : {
                x: pointerOffset.x,
                y: pointerOffset.y,
              }
        }
        transition={{
          type: "spring",
          stiffness: 35,
          damping: 22,
          mass: 1.2,
        }}
      />

      {/* Bottom obsidian depth anchor */}
      <div
        className="absolute inset-x-0 bottom-0 h-56"
        style={{
          background:
            "linear-gradient(180deg, transparent 0%, rgba(7,19,15,0.88) 78%, #07130F 100%)",
        }}
      />

      {/* Delicate slow-rotating geometric orbital light rings */}
      <svg
        viewBox="0 0 1200 800"
        fill="none"
        className="absolute inset-0 h-full w-full opacity-[0.16]"
        preserveAspectRatio="xMidYMid slice"
      >
        <motion.circle
          cx="860"
          cy="380"
          r="250"
          stroke="#21F58A"
          strokeOpacity="0.35"
          strokeWidth="1"
          strokeDasharray="6 14"
          animate={prefersReducedMotion ? undefined : { rotate: 360 }}
          transition={{ duration: 80, repeat: Infinity, ease: "linear" }}
          style={{ transformOrigin: "860px 380px" }}
        />
        <motion.circle
          cx="860"
          cy="380"
          r="355"
          stroke="#008542"
          strokeOpacity="0.45"
          strokeWidth="1"
          strokeDasharray="2 10"
          animate={prefersReducedMotion ? undefined : { rotate: -360 }}
          transition={{ duration: 110, repeat: Infinity, ease: "linear" }}
          style={{ transformOrigin: "860px 380px" }}
        />
        <circle
          cx="220"
          cy="660"
          r="210"
          stroke="#FFFFFF"
          strokeOpacity="0.08"
          strokeWidth="1"
        />
      </svg>

      {/* Ultra-subtle floating light particles (disabled when reduced motion is active) */}
      {!prefersReducedMotion &&
        SUBTLE_PARTICLES.map((p) => (
          <motion.span
            key={p.id}
            className="absolute rounded-full bg-[#21F58A]"
            style={{
              top: p.top,
              left: p.left,
              width: p.size,
              height: p.size,
              boxShadow: "0 0 12px rgba(33, 245, 138, 0.5)",
            }}
            animate={{
              opacity: [0.12, 0.45, 0.12],
              y: [0, -14, 0],
            }}
            transition={{
              duration: p.duration,
              delay: p.delay,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        ))}
    </div>
  );
}
