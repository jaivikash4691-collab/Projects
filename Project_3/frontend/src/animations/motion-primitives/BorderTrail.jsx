import { cn } from '@/lib/utils';
import { motion } from 'motion/react';

// Official Motion Primitives BorderTrail (https://motion-primitives.com)
export function BorderTrail({
  className,
  size = 64,
  transition,
  onAnimationComplete,
  style,
}) {
  const defaultTransition = {
    repeat: Infinity,
    duration: 5,
    ease: 'linear',
  };

  return (
    <div className="pointer-events-none absolute inset-0 rounded-[inherit] border border-transparent [mask-clip:padding-box,border-box] [mask-composite:intersect] [mask-image:linear-gradient(transparent,transparent),linear-gradient(#000,#000)]">
      <motion.div
        className={cn('absolute aspect-square bg-gradient-to-r from-[#E50935] via-[#FF4D6D] to-[#E50935]', className)}
        style={{
          width: size,
          offsetPath: `rect(0 auto auto 0 round ${size}px)`,
          ...style,
        }}
        animate={{
          offsetDistance: ['0%', '100%'],
        }}
        transition={transition || defaultTransition}
        onAnimationComplete={onAnimationComplete}
      />
    </div>
  );
}
