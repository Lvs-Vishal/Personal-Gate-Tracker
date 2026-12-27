import { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';

const INTERACTIVE_SELECTOR =
  'button, a, select, input, textarea, [role="button"], label[for]';

export function CustomCursor() {
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hoveringInteractive, setHoveringInteractive] = useState(false);
  const [pressed, setPressed] = useState(false);

  const rawX = useMotionValue(-100);
  const rawY = useMotionValue(-100);

  // Tuned light spring for responsive, non-floaty feel
  const ringX = useSpring(rawX, { stiffness: 520, damping: 38, mass: 0.35 });
  const ringY = useSpring(rawY, { stiffness: 520, damping: 38, mass: 0.35 });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;

    const pointerMq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)');

    const syncEnabled = () => {
      const active = pointerMq.matches && !reducedMq.matches;
      setEnabled(active);
      document.body.classList.toggle('oc-custom-cursor', active);
    };

    syncEnabled();
    pointerMq.addEventListener('change', syncEnabled);
    reducedMq.addEventListener('change', syncEnabled);

    return () => {
      pointerMq.removeEventListener('change', syncEnabled);
      reducedMq.removeEventListener('change', syncEnabled);
      document.body.classList.remove('oc-custom-cursor');
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const handleMove = (e: MouseEvent) => {
      rawX.set(e.clientX);
      rawY.set(e.clientY);
      if (!visible) setVisible(true);
      const target = e.target as Element | null;
      setHoveringInteractive(Boolean(target?.closest(INTERACTIVE_SELECTOR)));
    };
    const handleLeave = () => setVisible(false);
    const handleDown = () => setPressed(true);
    const handleUp = () => setPressed(false);

    window.addEventListener('mousemove', handleMove, { passive: true });
    document.addEventListener('mouseleave', handleLeave);
    window.addEventListener('mousedown', handleDown, { passive: true });
    window.addEventListener('mouseup', handleUp, { passive: true });

    return () => {
      window.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseleave', handleLeave);
      window.removeEventListener('mousedown', handleDown);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [enabled, rawX, rawY, visible]);

  // Completely unmounted on touch/mobile and reduced-motion devices
  if (!enabled) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[100] overflow-hidden">
      {/* Outer smooth ring */}
      <motion.div
        style={{
          x: ringX,
          y: ringY,
          translateX: '-50%',
          translateY: '-50%',
        }}
        animate={{
          opacity: visible ? 1 : 0,
          scale: pressed ? 0.78 : hoveringInteractive ? 1.55 : 1,
        }}
        transition={{ duration: 0.14, ease: 'easeOut' }}
        className={`fixed top-0 left-0 w-7 h-7 rounded-full border transition-colors duration-150 ${
          hoveringInteractive
            ? 'border-[#2DD4BF] bg-[#14B8A6]/12'
            : 'border-[#14B8A6]/55 bg-transparent'
        }`}
      />
      {/* Crisp center dot */}
      <motion.div
        style={{
          x: rawX,
          y: rawY,
          translateX: '-50%',
          translateY: '-50%',
        }}
        animate={{
          opacity: visible ? 1 : 0,
          scale: pressed ? 0.65 : hoveringInteractive ? 0.5 : 1,
        }}
        transition={{ duration: 0.1 }}
        className="fixed top-0 left-0 w-1.5 h-1.5 rounded-full bg-[#2DD4BF]"
      />
    </div>
  );
}
