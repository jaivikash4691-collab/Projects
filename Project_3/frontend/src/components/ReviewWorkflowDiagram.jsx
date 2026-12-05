import { useEffect, useRef } from 'react';
import { Binary, BrainCircuit, CheckSquare, FileText, Filter } from 'lucide-react';
import { runPipelineFlowTimeline } from '@/animations/anime/vantaTimelines';
import { Spotlight } from '@/animations/motion-primitives/Spotlight';

const STAGES = [
  {
    step: '01',
    title: 'Review Input',
    icon: FileText,
    detail: 'Raw Amazon product review text submitted individually or via multi-row CSV upload.',
    example: '"<p>Not worth it! Never worked properly.</p>"',
  },
  {
    step: '02',
    title: 'Text Processing',
    icon: Filter,
    detail: 'Strips HTML & URLs, normalizes whitespace, lowercases, and preserves negations (not, never, no).',
    example: '"not worth it! never worked properly."',
  },
  {
    step: '03',
    title: 'TF-IDF Conversion',
    icon: Binary,
    detail: 'Transforms text into a 10,000-dimension sparse vector across unigrams & bigrams (1, 2).',
    example: '[not: 0.31, not worth: 0.48, never: 0.39]',
  },
  {
    step: '04',
    title: 'ML Classification',
    icon: BrainCircuit,
    detail: 'Logistic Regression computes linear log-odds across TF-IDF weights and applies sigmoid calibration.',
    example: 'z = w·x + b → P(y=1|x) = 0.042',
  },
  {
    step: '05',
    title: 'Sentiment Prediction',
    icon: CheckSquare,
    detail: 'Returns POSITIVE or NEGATIVE class, calibrated class probabilities, and contributing tokens.',
    example: 'NEGATIVE (95.8% neg / 4.2% pos)',
  },
];

export function ReviewWorkflowDiagram() {
  const containerRef = useRef(null);

  useEffect(() => {
    const tl = runPipelineFlowTimeline(containerRef.current);
    return () => {
      tl?.pause();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
        {STAGES.map((stage, idx) => {
          const Icon = stage.icon;
          return (
            <div
              key={stage.step}
              className="vanta-flow-node relative rounded-2xl border border-[#292929] bg-[#121212] p-5 flex flex-col justify-between transition-colors"
            >
              <Spotlight size={180} />
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="font-mono text-xs font-bold text-[#FF4D6D]">STEP {stage.step}</span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#292929] bg-[#080808]">
                    <Icon className="w-4 h-4 text-[#E50935]" />
                  </div>
                </div>
                <h3 className="font-display text-base font-bold text-[#F5F5F5] mb-2">{stage.title}</h3>
                <p className="text-xs leading-relaxed text-[#A1A1AA]">{stage.detail}</p>
              </div>
              <div className="mt-4 rounded-lg border border-[#292929] bg-[#080808] p-2.5 font-mono text-[10px] text-[#F5F5F5]/90 break-words">
                {stage.example}
              </div>

              {idx < STAGES.length - 1 && (
                <div
                  className="hidden md:flex items-center pointer-events-none absolute -right-4 top-1/2 -translate-y-1/2 z-20"
                  aria-hidden="true"
                >
                  <svg width="24" height="12" viewBox="0 0 24 12">
                    <line
                      x1="0"
                      y1="6"
                      x2="20"
                      y2="6"
                      stroke="#E50935"
                      strokeWidth="2"
                      strokeDasharray="4 3"
                      className="vanta-flow-line"
                    />
                    <polygon points="18,2 24,6 18,10" fill="#E50935" />
                  </svg>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
