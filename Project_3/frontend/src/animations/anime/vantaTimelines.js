import { animate, createTimeline, stagger } from 'animejs';

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Sequential Anime.js v4 timeline for SVG signal paths and pipeline stage pulses.
 */
export function runPipelineFlowTimeline(containerEl) {
  if (!containerEl || prefersReducedMotion()) return null;

  const nodes = containerEl.querySelectorAll('.vanta-flow-node');
  const pulses = containerEl.querySelectorAll('.vanta-flow-pulse');
  const tracks = containerEl.querySelectorAll('.vanta-flow-line');

  const tl = createTimeline({
    loop: true,
    loopDelay: 700,
    defaults: { ease: 'inOutSine' },
  });

  if (nodes.length) {
    tl.add(nodes, {
      scale: [1, 1.04, 1],
      borderColor: ['#292929', '#E50935', '#292929'],
      duration: 650,
      delay: stagger(140),
    });
  }

  if (tracks.length) {
    tl.add(
      tracks,
      {
        strokeDashoffset: [36, 0],
        opacity: [0.35, 1, 0.45],
        duration: 850,
        delay: stagger(110),
      },
      '<-=450'
    );
  }

  if (pulses.length) {
    tl.add(
      pulses,
      {
        translateX: [0, 44],
        opacity: [0, 1, 0],
        duration: 700,
        delay: stagger(130),
      },
      '<-=750'
    );
  }

  return tl;
}

/**
 * Anime.js v4 staggered bar sweep for TF-IDF token contributions and probability gauges.
 */
export function animateStaggeredBars(elements) {
  if (!elements || !elements.length || prefersReducedMotion()) return null;
  return animate(elements, {
    scaleX: [0, 1],
    opacity: [0.25, 1],
    duration: 620,
    delay: stagger(55),
    ease: 'outExpo',
  });
}

/**
 * Anime.js v4 numeric counter tween for live telemetry numbers.
 */
export function animateCounterValue(targetObj, endValue, onUpdate, duration = 900) {
  if (prefersReducedMotion()) {
    onUpdate(endValue);
    return null;
  }
  return animate(targetObj, {
    value: endValue,
    duration,
    ease: 'outCubic',
    onUpdate: () => onUpdate(targetObj.value),
  });
}
