import { cn } from '@/lib/utils';
import { AnimatePresence, motion } from 'motion/react';
import { Children, cloneElement, useId, useState } from 'react';

// Official Motion Primitives AnimatedBackground (https://motion-primitives.com)
export function AnimatedBackground({
  children,
  defaultValue,
  onValueChange,
  className,
  transition,
  enableHover = false,
}) {
  const [uncontrolledId, setUncontrolledId] = useState(defaultValue ?? null);
  const uniqueId = useId();
  const activeId = defaultValue !== undefined ? defaultValue : uncontrolledId;

  const handleSetActiveId = (id) => {
    if (defaultValue === undefined) {
      setUncontrolledId(id);
    }
    if (onValueChange) {
      onValueChange(id);
    }
  };

  return Children.map(children, (child, index) => {
    const id = child.props['data-id'];
    const interactionProps = enableHover
      ? {
          onMouseEnter: (e) => {
            child.props.onMouseEnter?.(e);
            handleSetActiveId(id);
          },
          onMouseLeave: (e) => {
            child.props.onMouseLeave?.(e);
            handleSetActiveId(null);
          },
        }
      : {
          onClick: (e) => {
            child.props.onClick?.(e);
            handleSetActiveId(id);
          },
        };

    return cloneElement(
      child,
      {
        key: child.key ?? index,
        className: cn('relative inline-flex', child.props.className),
        'data-checked': activeId === id ? 'true' : 'false',
        ...interactionProps,
      },
      <>
        <AnimatePresence initial={false}>
          {activeId === id && (
            <motion.div
              layoutId={`background-${uniqueId}`}
              className={cn('absolute inset-0', className)}
              transition={transition || { type: 'spring', stiffness: 420, damping: 34 }}
              initial={{ opacity: defaultValue ? 1 : 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
          )}
        </AnimatePresence>
        <div className="relative z-10 flex items-center">{child.props.children}</div>
      </>
    );
  });
}
