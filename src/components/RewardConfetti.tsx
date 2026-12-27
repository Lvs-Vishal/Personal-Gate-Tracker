import { useEffect, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

interface RewardConfettiProps {
  burstKey: number;
  onDone?: () => void;
}

const COLORS = ['#14B8A6', '#2DD4BF', '#34D399', '#38BDF8', '#E8EFF4'];

export function RewardConfetti({ burstKey, onDone }: RewardConfettiProps) {
  const prefersReduced = useReducedMotion();

  const particles = useMemo(() => {
    return Array.from({ length: 16 }, (_, i) => {
      const angle = (i / 16) * Math.PI * 2 + (i % 2 === 0 ? 0.12 : -0.12);
      const distance = 68 + (i % 4) * 28;
      return {
        id: i,
        tx: Math.cos(angle) * distance,
        ty: Math.sin(angle) * distance - 24,
        rot: (i % 2 === 0 ? 1 : -1) * (120 + (i % 3) * 65),
        color: COLORS[i % COLORS.length],
        size: i % 3 === 0 ? 7 : 5,
        isCircle: i % 2 === 0,
      };
    });
  }, []);

  useEffect(() => {
    if (burstKey === 0) return;
    const t = window.setTimeout(() => {
      onDone?.();
    }, 820);
    return () => window.clearTimeout(t);
  }, [burstKey, onDone]);

  if (burstKey === 0 || prefersReduced) return null;

  return (
    <div
      key={burstKey}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center overflow-hidden"
    >
      <div className="relative">
        {particles.map((p) => (
          <motion.span
            key={p.id}
            initial={{ opacity: 1, x: 0, y: 0, scale: 0.4, rotate: 0 }}
            animate={{
              opacity: [1, 1, 0],
              x: p.tx,
              y: p.ty,
              scale: [0.4, 1.15, 0.7],
              rotate: p.rot,
            }}
            transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
            style={{
              backgroundColor: p.color,
              width: p.size,
              height: p.size,
              borderRadius: p.isCircle ? '9999px' : '2px',
            }}
            className="absolute left-0 top-0"
          />
        ))}
      </div>
    </div>
  );
}
