import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eraser, FileSpreadsheet, Loader2, Sparkles } from 'lucide-react';
import { BorderTrail } from '@/animations/motion-primitives/BorderTrail';
import { SentimentResultCard } from '@/components/SentimentResultCard';
import { BackendStatusBanner } from '@/components/BackendStatusBanner';
import { extractApiError, predictReview } from '@/services/api';

const MAX_CHARS = 15000;

const EXAMPLE_REVIEWS = [
  {
    label: 'Strong Positive',
    text: 'Absolutely phenomenal wireless headphones! Noise cancellation blocks out my entire subway commute, battery easily lasts 35 hours, and the ear pads stay comfortable all day.',
  },
  {
    label: 'Strong Negative',
    text: 'Total waste of money. The charging port snapped loose after three days, the plastic smells burnt, and customer support completely ignored two warranty emails.',
  },
  {
    label: 'Negation Test',
    text: 'Not good at all. It never connected reliably to Bluetooth, had no bass response, and was definitely not worth half the listed price.',
  },
  {
    label: 'Detailed Tech Review',
    text: 'I upgraded from the previous generation SSD for 4K video editing on the road. Transfer speeds consistently saturate USB-C at 980 MB/s and the aluminum enclosure stays cool even during 100GB project backups. Compact, rugged, and zero thermal throttling.',
  },
];

export function AnalyzerPage() {
  const [reviewText, setReviewText] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleAnalyze = async (e) => {
    e.preventDefault();
    const trimmed = reviewText.trim();
    if (!trimmed) {
      setError('Please enter a product review before clicking Analyze.');
      return;
    }
    if (trimmed.length > MAX_CHARS) {
      setError(`Review exceeds maximum length of ${MAX_CHARS.toLocaleString()} characters.`);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await predictReview(trimmed, true);
      setResult(data);
    } catch (err) {
      setError(extractApiError(err));
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setReviewText('');
    setResult(null);
    setError(null);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF4D6D]">
            Live Single-Review Inference
          </span>
          <h1 className="mt-2 font-display text-3xl sm:text-5xl font-bold text-[#F5F5F5]">
            Sentiment Analyzer
          </h1>
          <p className="mt-2 text-sm text-[#A1A1AA] max-w-2xl">
            Enter any Amazon product review to execute real-time text preprocessing, TF-IDF vectorization, and
            Logistic Regression sentiment classification on the FastAPI backend.
          </p>
        </div>

        <Link
          to="/batch"
          className="inline-flex items-center gap-2 rounded-xl border border-[#292929] bg-[#121212] px-4 py-2.5 text-xs font-semibold text-[#F5F5F5] hover:border-[#E50935]/60 transition self-start"
        >
          <FileSpreadsheet className="w-4 h-4 text-[#FF4D6D]" />
          Switch to Batch CSV
        </Link>
      </div>

      {/* Example Quick Fill Pills */}
      <div className="space-y-2">
        <span className="block font-mono text-[11px] uppercase tracking-widest text-[#A1A1AA]">
          Load Example Review
        </span>
        <div className="flex flex-wrap gap-2">
          {EXAMPLE_REVIEWS.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => {
                setReviewText(ex.text);
                setError(null);
              }}
              className="rounded-lg border border-[#292929] bg-[#121212] px-3.5 py-2 text-xs font-medium text-[#F5F5F5] hover:border-[#E50935]/60 hover:bg-[#1a1a1d] transition cursor-pointer"
            >
              {ex.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Input Form */}
      <form
        onSubmit={handleAnalyze}
        className="relative rounded-2xl border border-[#292929] bg-[#121212] p-6 sm:p-8"
      >
        <BorderTrail size={80} />
        <div className="flex items-center justify-between mb-3">
          <label htmlFor="review-input" className="font-mono text-xs uppercase tracking-widest text-[#A1A1AA]">
            Product Review Input
          </label>
          <span
            data-testid="char-counter"
            className={`font-mono text-xs ${
              reviewText.length > MAX_CHARS ? 'text-[#FF4D6D]' : 'text-[#A1A1AA]'
            }`}
          >
            {reviewText.length.toLocaleString()} / {MAX_CHARS.toLocaleString()} chars
          </span>
        </div>

        <textarea
          id="review-input"
          rows={6}
          value={reviewText}
          onChange={(e) => setReviewText(e.target.value)}
          placeholder="Paste or type an Amazon product review here (e.g., 'Battery life is outstanding and setup took under two minutes...')"
          className="w-full rounded-xl border border-[#292929] bg-[#080808] p-4 text-sm sm:text-base text-[#F5F5F5] placeholder-[#A1A1AA]/45 focus:border-[#E50935] focus:outline-none transition resize-y"
        />

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-2 rounded-xl border border-[#292929] bg-[#080808] px-4 py-2.5 text-xs font-semibold text-[#A1A1AA] hover:text-white hover:border-[#292929]/90 transition cursor-pointer"
          >
            <Eraser className="w-4 h-4" />
            Clear
          </button>

          <button
            type="submit"
            disabled={loading}
            data-testid="analyze-submit-btn"
            className="inline-flex items-center gap-2 rounded-xl bg-[#E50935] px-6 py-3 text-sm font-semibold text-white shadow-[0_0_24px_-6px_rgba(229,9,53,0.8)] hover:bg-[#ff1947] transition disabled:opacity-60 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? 'Analyzing via FastAPI...' : 'Analyze Sentiment'}
          </button>
        </div>
      </form>

      {error && <BackendStatusBanner error={error} />}

      {loading && (
        <div className="rounded-2xl border border-[#E50935]/40 bg-[#121212] p-8 flex items-center justify-center gap-3 text-sm font-mono text-[#FF4D6D]">
          <Loader2 className="w-5 h-5 animate-spin" />
          Running TF-IDF vectorization & Logistic Regression inference...
        </div>
      )}

      {!loading && result && <SentimentResultCard result={result} />}
    </div>
  );
}
