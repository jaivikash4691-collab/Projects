import { cn } from '@/lib/utils';
import { motion } from 'motion/react';

// Official Motion Primitives GlowEffect (https://motion-primitives.com)
export function GlowEffect({
  className,
  style,
  colors = ['#E50935', '#FF4D6D', '#8F001F', '#E50935'],
  mode = 'pulse',
  blur = 'strong',
  transition,
  scale = 1,
  duration = 5,
}) {
  const baseTransition = {
    repeat: Infinity,
    duration,
    ease: 'linear',
  };

  const animations = {
    rotate: {
      background: [
        `conic-gradient(from 0deg at 50% 50%, ${colors.join(', ')})`,
        `conic-gradient(from 360deg at 50% 50%, ${colors.join(', ')})`,
      ],
      transition: transition ?? baseTransition,
    },
    pulse: {
      background: colors.map(
        (color) => `radial-gradient(circle at 50% 50%, ${color} 0%, transparent 72%)`
      ),
      scale: [1 * scale, 1.08 * scale, 1 * scale],
      opacity: [0.35, 0.65, 0.35],
      transition: transition ?? { ...baseTransition, repeatType: 'mirror' },
    },
    breathe: {
      background: colors.map(
        (color) => `radial-gradient(circle at 50% 50%, ${color} 0%, transparent 72%)`
      ),
      scale: [1 * scale, 1.05 * scale, 1 * scale],
      transition: transition ?? { ...baseTransition, repeatType: 'mirror' },
    },
    static: {
      background: `linear-gradient(to right, ${colors.join(', ')})`,
    },
  };

  const presets = {
    softest: 'blur-xs',
    soft: 'blur-sm',
    medium: 'blur-md',
    strong: 'blur-lg',
    stronger: 'blur-xl',
    strongest: 'blur-2xl',
    none: 'blur-none',
  };

  const blurClass = typeof blur === 'number' ? '' : presets[blur] || 'blur-lg';

  return (
    <motion.div
      style={{
        ...style,
        '--scale': scale,
        willChange: 'transform',
        backfaceVisibility: 'hidden',
      }}
      animate={animations[mode] || animations.pulse}
      className={cn(
        'pointer-events-none absolute inset-0 h-full w-full scale-[var(--scale)] transform-gpu',
        blurClass,
        className
      )}
    />
  );
}
