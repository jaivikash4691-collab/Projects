import React from 'react';
import { cn } from '@/lib/utils';
import { AnimatePresence, motion } from 'motion/react';

const defaultStaggerTimes = {
  char: 0.028,
  word: 0.05,
  line: 0.1,
};

const defaultContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
  exit: {
    transition: { staggerChildren: 0.05, staggerDirection: -1 },
  },
};

const presetVariants = {
  blur: {
    container: defaultContainerVariants,
    item: {
      hidden: { opacity: 0, filter: 'blur(10px)' },
      visible: { opacity: 1, filter: 'blur(0px)' },
      exit: { opacity: 0, filter: 'blur(10px)' },
    },
  },
  'fade-in-blur': {
    container: defaultContainerVariants,
    item: {
      hidden: { opacity: 0, y: 18, filter: 'blur(10px)' },
      visible: { opacity: 1, y: 0, filter: 'blur(0px)' },
      exit: { opacity: 0, y: 18, filter: 'blur(10px)' },
    },
  },
  fade: {
    container: defaultContainerVariants,
    item: {
      hidden: { opacity: 0 },
      visible: { opacity: 1 },
      exit: { opacity: 0 },
    },
  },
  slide: {
    container: defaultContainerVariants,
    item: {
      hidden: { opacity: 0, y: 18 },
      visible: { opacity: 1, y: 0 },
      exit: { opacity: 0, y: 18 },
    },
  },
};

const AnimationSegment = React.memo(({ segment, variants, per }) => {
  if (per === 'line') {
    return (
      <motion.span variants={variants} className="block">
        {segment}
      </motion.span>
    );
  }
  if (per === 'word') {
    return (
      <motion.span aria-hidden="true" variants={variants} className="inline-block whitespace-pre">
        {segment}
      </motion.span>
    );
  }
  return (
    <motion.span className="inline-block whitespace-pre">
      {segment.split('').map((char, idx) => (
        <motion.span
          key={`char-${idx}`}
          aria-hidden="true"
          variants={variants}
          className="inline-block whitespace-pre"
        >
          {char}
        </motion.span>
      ))}
    </motion.span>
  );
});

AnimationSegment.displayName = 'AnimationSegment';

// Official Motion Primitives TextEffect (https://motion-primitives.com)
export function TextEffect({
  children,
  per = 'word',
  as = 'p',
  className,
  preset = 'fade-in-blur',
  delay = 0,
  speedReveal = 1,
  speedSegment = 1,
  trigger = true,
  style,
}) {
  const text = typeof children === 'string' ? children : String(children ?? '');
  const segments = per === 'line' ? text.split('\n') : text.split(/(\s+)/);
  const MotionTag = motion[as] || motion.p;
  const baseVariants = presetVariants[preset] || presetVariants.fade;
  const stagger = (defaultStaggerTimes[per] || 0.05) / speedReveal;
  const duration = 0.35 / speedSegment;

  const containerVariants = {
    ...baseVariants.container,
    visible: {
      ...baseVariants.container.visible,
      transition: {
        staggerChildren: stagger,
        delayChildren: delay,
      },
    },
  };

  const itemVariants = {
    ...baseVariants.item,
    visible: {
      ...baseVariants.item.visible,
      transition: { duration },
    },
  };

  return (
    <AnimatePresence mode="popLayout">
      {trigger && (
        <MotionTag
          initial="hidden"
          animate="visible"
          exit="exit"
          variants={containerVariants}
          className={cn(className)}
          style={style}
        >
          {per !== 'line' ? <span className="sr-only">{text}</span> : null}
          {segments.map((segment, index) => (
            <AnimationSegment
              key={`${per}-${index}-${segment}`}
              segment={segment}
              variants={itemVariants}
              per={per}
            />
          ))}
        </MotionTag>
      )}
    </AnimatePresence>
  );
}
