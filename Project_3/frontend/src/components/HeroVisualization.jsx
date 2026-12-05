import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, Cpu, Sparkles, XCircle } from 'lucide-react';
import { createTimeline, stagger } from 'animejs';
import { BorderTrail } from '@/animations/motion-primitives/BorderTrail';
import { GlowEffect } from '@/animations/motion-primitives/GlowEffect';

export function HeroVisualization() {
  const svgRef = useRef(null);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;

    const paths = el.querySelectorAll('.hero-data-line');
    const nodes = el.querySelectorAll('.hero-pulse-dot');

    const tl = createTimeline({
      loop: true,
      loopDelay: 400,
    });

    if (paths.length) {
      tl.add(paths, {
        strokeDashoffset: [120, 0],
        opacity: [0.25, 0.95, 0.35],
        duration: 1800,
        delay: stagger(200),
        ease: 'inOutSine',
      });
    }

    if (nodes.length) {
      tl.add(
        nodes,
        {
          scale: [0.7, 1.4, 0.7],
          opacity: [0.3, 1, 0.3],
          duration: 1400,
          delay: stagger(180),
          ease: 'inOutQuad',
        },
        '<-=1400'
      );
    }

    return () => {
      tl.pause();
    };
  }, []);

  return (
    <div className="relative mx-auto w-full max-w-xl select-none">
      {/* Ambient crimson glow behind visualization */}
      <GlowEffect
        colors={['#E50935', '#FF4D6D', '#4A0413']}
        mode="pulse"
        blur="stronger"
        scale={0.92}
        className="opacity-45"
      />

      <div className="relative rounded-3xl border border-[#292929] bg-[#0e0e10]/95 p-5 sm:p-7 shadow-[0_30px_90px_-30px_rgba(229,9,53,0.45)] overflow-hidden">
        <BorderTrail size={90} className="from-[#E50935] via-[#FF4D6D] to-[#E50935]" />

        {/* Animated SVG Data Lines connecting cards to Classifier Core */}
        <svg
          ref={svgRef}
          viewBox="0 0 500 320"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-80"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="crimsonStream" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#292929" />
              <stop offset="50%" stopColor="#E50935" />
              <stop offset="100%" stopColor="#FF4D6D" />
            </linearGradient>
          </defs>
          <path
            d="M 100 85 C 185 85, 195 160, 250 160"
            fill="none"
            stroke="url(#crimsonStream)"
            strokeWidth="1.8"
            strokeDasharray="6 6"
            className="hero-data-line"
          />
          <path
            d="M 100 235 C 185 235, 195 160, 250 160"
            fill="none"
            stroke="url(#crimsonStream)"
            strokeWidth="1.8"
            strokeDasharray="6 6"
            className="hero-data-line"
          />
          <path
            d="M 250 160 C 310 160, 320 85, 405 85"
            fill="none"
            stroke="#22C55E"
            strokeOpacity="0.6"
            strokeWidth="1.8"
            strokeDasharray="6 6"
            className="hero-data-line"
          />
          <path
            d="M 250 160 C 310 160, 320 235, 405 235"
            fill="none"
            stroke="#E50935"
            strokeOpacity="0.75"
            strokeWidth="1.8"
            strokeDasharray="6 6"
            className="hero-data-line"
          />
          <circle cx="178" cy="118" r="4" fill="#FF4D6D" className="hero-pulse-dot" />
          <circle cx="178" cy="204" r="4" fill="#E50935" className="hero-pulse-dot" />
          <circle cx="322" cy="118" r="4" fill="#22C55E" className="hero-pulse-dot" />
          <circle cx="322" cy="204" r="4" fill="#E50935" className="hero-pulse-dot" />
        </svg>

        {/* Top Bar */}
        <div className="relative z-10 mb-5 flex items-center justify-between border-b border-[#292929] pb-3">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#E50935]" />
            <span className="font-mono text-[11px] uppercase tracking-widest text-[#A1A1AA]">
              TF-IDF + Logistic Regression Stream
            </span>
          </div>
          <span className="rounded-full border border-[#E50935]/40 bg-[#E50935]/10 px-2.5 py-0.5 font-mono text-[10px] text-[#FF4D6D]">
            ILLUSTRATIVE FLOW
          </span>
        </div>

        {/* Center Interactive Pipeline Canvas */}
        <div className="relative z-10 grid grid-cols-1 gap-4 sm:grid-cols-12 items-center py-2">
          {/* Incoming Raw Review Cards */}
          <div className="sm:col-span-5 space-y-3">
            <motion.div
              animate={{ y: [-3, 3, -3] }}
              transition={{ repeat: Infinity, duration: 5.5, ease: 'easeInOut' }}
              className="rounded-xl border border-[#292929] bg-[#141416] p-3.5 shadow-lg"
            >
              <div className="flex items-center justify-between text-[10px] font-mono text-[#A1A1AA] mb-1.5">
                <span>REVIEW #4812</span>
                <span className="text-emerald-400">4–5 STARS</span>
              </div>
              <p className="text-xs text-[#F5F5F5] leading-relaxed">
                "Crystal clear ANC audio and battery easily lasts a full week."
              </p>
            </motion.div>

            <motion.div
              animate={{ y: [3, -3, 3] }}
              transition={{ repeat: Infinity, duration: 6.2, ease: 'easeInOut' }}
              className="rounded-xl border border-[#292929] bg-[#141416] p-3.5 shadow-lg"
            >
              <div className="flex items-center justify-between text-[10px] font-mono text-[#A1A1AA] mb-1.5">
                <span>REVIEW #9041</span>
                <span className="text-[#FF4D6D]">1–2 STARS</span>
              </div>
              <p className="text-xs text-[#F5F5F5] leading-relaxed">
                "Not worth the price. Never charged properly after day two."
              </p>
            </motion.div>
          </div>

          {/* Central ML Inference Node */}
          <div className="sm:col-span-2 flex flex-col items-center justify-center py-2">
            <motion.div
              whileHover={{ scale: 1.06 }}
              className="relative flex h-16 w-16 flex-col items-center justify-center rounded-2xl border border-[#E50935]/70 bg-[#17090d] shadow-[0_0_30px_rgba(229,9,53,0.45)]"
            >
              <Cpu className="w-6 h-6 text-[#FF4D6D]" />
              <span className="mt-1 font-mono text-[9px] font-bold tracking-wider text-white">ML</span>
            </motion.div>
            <div className="mt-2 hidden sm:flex items-center gap-1 text-[10px] font-mono text-[#A1A1AA]">
              <span>10K N-GRAMS</span>
              <ArrowRight className="w-3 h-3 text-[#E50935]" />
            </div>
          </div>

          {/* Floating Classified Sentiment Outputs */}
          <div className="sm:col-span-5 space-y-3">
            <motion.div
              animate={{ y: [3, -4, 3] }}
              transition={{ repeat: Infinity, duration: 5.2, ease: 'easeInOut' }}
              className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-3.5"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  POSITIVE
                </span>
                <span className="font-mono text-xs font-semibold text-emerald-300">P(pos) High</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#1d1d21] overflow-hidden">
                <div className="h-full w-[92%] rounded-full bg-emerald-400" />
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                  +clear
                </span>
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                  +easily
                </span>
              </div>
            </motion.div>

            <motion.div
              animate={{ y: [-3, 4, -3] }}
              transition={{ repeat: Infinity, duration: 5.8, ease: 'easeInOut' }}
              className="rounded-xl border border-[#E50935]/45 bg-[#2a0710]/40 p-3.5"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF4D6D]">
                  <XCircle className="w-4 h-4" />
                  NEGATIVE
                </span>
                <span className="font-mono text-xs font-semibold text-[#FF4D6D]">P(neg) High</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#1d1d21] overflow-hidden">
                <div className="h-full w-[94%] rounded-full bg-[#E50935]" />
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                <span className="rounded bg-[#E50935]/20 px-1.5 py-0.5 font-mono text-[10px] text-[#FF4D6D]">
                  -not worth
                </span>
                <span className="rounded bg-[#E50935]/20 px-1.5 py-0.5 font-mono text-[10px] text-[#FF4D6D]">
                  -never
                </span>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Bottom Signal Telemetry */}
        <div className="relative z-10 mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#292929] pt-3 text-[11px] font-mono text-[#A1A1AA]">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#E50935]" />
            Negation-preserving TF-IDF (1,2)-grams
          </span>
          <span className="text-[#F5F5F5]">Scikit-learn Pipeline</span>
        </div>
      </div>
    </div>
  );
}
