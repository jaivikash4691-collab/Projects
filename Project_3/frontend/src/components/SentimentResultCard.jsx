import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, ChevronDown, ChevronUp, Clock, Cpu, Info, XCircle } from 'lucide-react';
import { BorderTrail } from '@/animations/motion-primitives/BorderTrail';
import { animateStaggeredBars } from '@/animations/anime/vantaTimelines';

export function SentimentResultCard({ result }) {
  const [showCleaned, setShowCleaned] = useState(false);
  const barsRef = useRef(null);

  useEffect(() => {
    if (!result || !barsRef.current) return;
    const barEls = barsRef.current.querySelectorAll('.vanta-token-bar');
    animateStaggeredBars(barEls);
  }, [result]);

  if (!result) return null;

  const isPositive = result.sentiment === 'POSITIVE';
  const posPct = (result.positive_probability * 100).toFixed(2);
  const negPct = (result.negative_probability * 100).toFixed(2);

  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className={`relative rounded-2xl border p-6 sm:p-8 bg-[#121212] ${
        isPositive ? 'border-emerald-500/40' : 'border-[#E50935]/50'
      }`}
    >
      <BorderTrail
        size={85}
        className={
          isPositive
            ? 'from-emerald-400 via-emerald-500 to-emerald-700'
            : 'from-[#E50935] via-[#FF4D6D] to-[#E50935]'
        }
      />

      {/* Header Verdict */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#292929] pb-6">
        <div className="flex items-center gap-4">
          <div
            className={`flex h-14 w-14 items-center justify-center rounded-2xl border ${
              isPositive
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400 shadow-[0_0_30px_-8px_rgba(34,197,94,0.6)]'
                : 'border-[#E50935]/50 bg-[#E50935]/15 text-[#FF4D6D] shadow-[0_0_30px_-8px_rgba(229,9,53,0.65)]'
            }`}
          >
            {isPositive ? <CheckCircle2 className="w-7 h-7" /> : <XCircle className="w-7 h-7" />}
          </div>
          <div>
            <div className="font-mono text-xs uppercase tracking-widest text-[#A1A1AA]">
              Predicted Sentiment
            </div>
            <div className="flex items-center gap-3 mt-1">
              <span
                data-testid="prediction-sentiment-label"
                className={`font-display text-3xl font-bold tracking-tight ${
                  isPositive ? 'text-emerald-400' : 'text-[#FF4D6D]'
                }`}
              >
                {result.sentiment}
              </span>
              <span className="whitespace-nowrap rounded-md border border-[#292929] bg-[#080808] px-2.5 py-0.5 font-mono text-xs text-[#A1A1AA]">
                Class {result.predicted_class}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[#A1A1AA]">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#292929] bg-[#080808] px-3 py-1.5">
            <Clock className="w-3.5 h-3.5 text-[#E50935]" />
            {result.processing_time_ms} ms
          </span>
          {result.model_info && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#292929] bg-[#080808] px-3 py-1.5">
              <Cpu className="w-3.5 h-3.5 text-[#FF4D6D]" />
              {result.model_info.algorithm}
            </span>
          )}
        </div>
      </div>

      {/* Animated Probability Bars */}
      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="rounded-xl border border-[#292929] bg-[#080808] p-4">
          <div className="flex items-center justify-between text-xs font-mono mb-2">
            <span className="text-emerald-400 font-semibold">POSITIVE PROBABILITY</span>
            <span data-testid="positive-probability-value" className="text-base font-bold text-[#F5F5F5]">
              {posPct}%
            </span>
          </div>
          <div className="h-3 w-full rounded-full bg-[#1a1a1d] overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, Math.max(0, result.positive_probability * 100))}%` }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-emerald-400"
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#292929] bg-[#080808] p-4">
          <div className="flex items-center justify-between text-xs font-mono mb-2">
            <span className="text-[#FF4D6D] font-semibold">NEGATIVE PROBABILITY</span>
            <span data-testid="negative-probability-value" className="text-base font-bold text-[#F5F5F5]">
              {negPct}%
            </span>
          </div>
          <div className="h-3 w-full rounded-full bg-[#1a1a1d] overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, Math.max(0, result.negative_probability * 100))}%` }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="h-full rounded-full bg-gradient-to-r from-[#8F001F] via-[#E50935] to-[#FF4D6D]"
            />
          </div>
        </div>
      </div>

      {/* Probability vs Certainty Clarification */}
      <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#292929]/80 bg-[#0c0c0e] px-3.5 py-2.5 text-[11px] text-[#A1A1AA]">
        <Info className="w-4 h-4 text-[#FF4D6D] shrink-0 mt-0.5" />
        <span>
          These values are model-estimated class probabilities from Logistic Regression log-odds over TF-IDF
          n-grams. High class probability indicates strong statistical alignment with training patterns, not
          guaranteed human-level certainty on sarcasm or ambiguous phrasing.
        </span>
      </div>

      {/* Token Contributions (Explainable ML from real LogisticRegression.coef_) */}
      {result.token_contributions?.length > 0 && (
        <div ref={barsRef} className="mt-6">
          <h4 className="font-mono text-xs uppercase tracking-widest text-[#A1A1AA] mb-3">
            Top Influential N-Grams Detected in Review
          </h4>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {result.token_contributions.map((tok) => {
              const isPosTok = tok.direction === 'POSITIVE';
              return (
                <div
                  key={tok.token}
                  className="flex items-center justify-between rounded-lg border border-[#292929] bg-[#080808] px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`h-2 w-2 rounded-full shrink-0 ${
                        isPosTok ? 'bg-emerald-400' : 'bg-[#E50935]'
                      }`}
                    />
                    <span className="font-mono text-[#F5F5F5] truncate">"{tok.token}"</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-16 h-1.5 rounded-full bg-[#1a1a1d] overflow-hidden">
                      <div
                        className={`vanta-token-bar h-full origin-left rounded-full ${
                          isPosTok ? 'bg-emerald-400' : 'bg-[#E50935]'
                        }`}
                        style={{
                          width: `${Math.min(100, Math.max(15, Math.abs(tok.contribution) * 85))}%`,
                        }}
                      />
                    </div>
                    <span
                      className={`font-mono text-[11px] font-semibold ${
                        isPosTok ? 'text-emerald-400' : 'text-[#FF4D6D]'
                      }`}
                    >
                      {tok.contribution > 0 ? `+${tok.contribution}` : tok.contribution}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Analyzed Review Text & Preprocessed View */}
      <div className="mt-6 rounded-xl border border-[#292929] bg-[#080808] p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="font-mono text-[11px] uppercase tracking-widest text-[#A1A1AA]">
            Submitted Review Text
          </span>
          {result.cleaned_text && (
            <button
              type="button"
              onClick={() => setShowCleaned((v) => !v)}
              className="inline-flex items-center gap-1 font-mono text-[11px] text-[#FF4D6D] hover:underline cursor-pointer"
            >
              {showCleaned ? 'Hide Normalized Text' : 'Inspect Normalized Text'}
              {showCleaned ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
        <p className="text-sm text-[#F5F5F5] leading-relaxed">{result.review_text}</p>
        {showCleaned && result.cleaned_text && (
          <div className="mt-3 border-t border-[#292929] pt-3">
            <span className="block font-mono text-[10px] uppercase tracking-widest text-[#A1A1AA] mb-1">
              Preprocessed Input Fed to TfidfVectorizer
            </span>
            <p className="font-mono text-xs text-[#A1A1AA] break-words">{result.cleaned_text}</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}
