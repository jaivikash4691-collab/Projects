import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Cpu,
  FileSpreadsheet,
  Gauge,
  Layers,
  Loader2,
  RefreshCw,
  SearchCheck,
  Sparkles,
  Upload,
  XCircle,
  Zap,
} from 'lucide-react';
import Particles from '@/animations/reactbits/Particles';
import BlurText from '@/animations/reactbits/BlurText';
import Magnet from '@/animations/reactbits/Magnet';
import SpotlightCard from '@/animations/reactbits/SpotlightCard';
import CountUp from '@/animations/reactbits/CountUp';
import ShinyText from '@/animations/reactbits/ShinyText';
import { TextEffect } from '@/animations/motion-primitives/TextEffect';
import { BorderTrail } from '@/animations/motion-primitives/BorderTrail';
import { GlowEffect } from '@/animations/motion-primitives/GlowEffect';
import { HeroVisualization } from '@/components/HeroVisualization';
import { ReviewWorkflowDiagram } from '@/components/ReviewWorkflowDiagram';
import { SentimentResultCard } from '@/components/SentimentResultCard';
import { BackendStatusBanner } from '@/components/BackendStatusBanner';
import { useModelData } from '@/hooks/useModelData';
import { extractApiError, predictBatch, predictReview } from '@/services/api';

const PREVIEW_SAMPLE_REVIEWS = [
  'Outstanding noise cancellation and rich balanced bass. Easily the best headphones I have bought on Amazon.',
  'Stopped powering on after three days. Cheap plastic hinge snapped and customer service never replied.',
  'Not good at all. Never held a charge past two hours and no manual was included in the box.',
  'Heats water remarkably fast and pours cleanly without dripping. Solid stainless steel build.',
];

const FEATURES = [
  {
    icon: Zap,
    title: 'Instant Sentiment Prediction',
    description:
      'Sub-10ms live inference via FastAPI & serialized Scikit-learn pipeline over normalized product review text.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Batch CSV Analysis',
    description:
      'Drag-and-drop Amazon review spreadsheets with column mapping, summary telemetry, and exportable prediction CSVs.',
  },
  {
    icon: BarChart3,
    title: 'Model Performance Evaluation',
    description:
      'Real test-split Accuracy, Precision, Recall, F1-score, ROC-AUC, and Confusion Matrix served straight from training.',
  },
  {
    icon: Layers,
    title: 'Review Analytics',
    description:
      'Separate Recharts visualizations for training corpus balance, benchmark comparisons, and user prediction history.',
  },
  {
    icon: Gauge,
    title: 'Confidence Visualization',
    description:
      'Displays calibrated Logistic Regression probabilities for both POSITIVE and NEGATIVE classes with transparent framing.',
  },
  {
    icon: SearchCheck,
    title: 'Explainable Model Insights',
    description:
      'Inspect exact TF-IDF unigram and bigram feature weights driving every classification, including negation cues.',
  },
];

const TECH_STACK = [
  { name: 'Python 3.14', role: 'Core ML & Runtime' },
  { name: 'Pandas', role: 'Cleaning & Deduplication' },
  { name: 'NumPy', role: 'Vectorized Math' },
  { name: 'Scikit-learn', role: 'Pipeline & Evaluation' },
  { name: 'TF-IDF', role: '10K (1,2)-gram Features' },
  { name: 'Logistic Regression', role: 'Deployed Classifier' },
  { name: 'FastAPI', role: 'Typed Async REST API' },
  { name: 'React + Vite', role: 'Animated UI Platform' },
];

export function LandingPage() {
  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroVisualY = useTransform(scrollYProgress, [0, 1], [0, 48]);

  const { metrics, loading: metricsLoading, error: metricsError, refresh: refreshMetrics } = useModelData();

  const [previewResults, setPreviewResults] = useState([]);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [previewError, setPreviewError] = useState(null);

  const [demoText, setDemoText] = useState(
    'This mechanical keyboard feels solid, responsive, and comfortable for all-day coding. Zero wobble and crisp keycaps!'
  );
  const [demoResult, setDemoResult] = useState(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState(null);

  const loadLivePreview = async () => {
    setPreviewLoading(true);
    setPreviewError(null);
    try {
      const res = await predictBatch(PREVIEW_SAMPLE_REVIEWS, 'landing_preview', false);
      setPreviewResults(res.results || []);
    } catch (err) {
      setPreviewError(extractApiError(err));
    } finally {
      setPreviewLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    predictBatch(PREVIEW_SAMPLE_REVIEWS, 'landing_preview', false)
      .then((res) => {
        if (!active) return;
        setPreviewResults(res.results || []);
        setPreviewError(null);
      })
      .catch((err) => {
        if (active) setPreviewError(extractApiError(err));
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDemoSubmit = async (e) => {
    e.preventDefault();
    if (!demoText.trim()) {
      setDemoError('Please enter a product review before running inference.');
      return;
    }
    setDemoLoading(true);
    setDemoError(null);
    try {
      const res = await predictReview(demoText, true);
      setDemoResult(res);
    } catch (err) {
      setDemoError(extractApiError(err));
    } finally {
      setDemoLoading(false);
    }
  };

  const evalData = metrics?.evaluation;

  return (
    <div className="overflow-x-hidden">
      {/* SECTION 1: HERO */}
      <section ref={heroRef} className="relative min-h-[90vh] flex items-center border-b border-[#292929] overflow-hidden">
        {/* React Bits WebGL2 Particle Constellation */}
        <div className="pointer-events-none absolute inset-0 opacity-75">
          <Particles
            particleCount={145}
            particleColors={['#E50935', '#FF4D6D', '#F5F5F5']}
            connections={true}
            connectionDistance={115}
            speed={0.14}
            particleBaseSize={85}
            glow={0.7}
            opacity={0.75}
          />
        </div>

        {/* Radial crimson hero backlight */}
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_30%,rgba(229,9,53,0.18),transparent_55%),radial-gradient(ellipse_at_15%_80%,rgba(255,77,109,0.08),transparent_50%)]"
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto max-w-7xl w-full px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6 space-y-7">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                className="inline-flex items-center gap-2.5 rounded-full border border-[#E50935]/40 bg-[#121212]/90 px-4 py-1.5"
              >
                <span className="h-2 w-2 rounded-full bg-[#E50935] animate-pulse" />
                <ShinyText
                  text="Understand Every Review. Discover Every Sentiment."
                  color="#A1A1AA"
                  shineColor="#FF4D6D"
                  speed={2.8}
                  className="font-mono text-xs font-medium tracking-wide"
                />
              </motion.div>

              <div>
                <h1 className="font-display text-5xl sm:text-6xl xl:text-7xl font-extrabold leading-[0.95] tracking-tight text-[#F5F5F5]">
                  <BlurText
                    text="EVERY REVIEW"
                    animateBy="words"
                    delay={90}
                    trigger="load"
                    className="block"
                  />
                  <BlurText
                    text="TELLS A STORY."
                    animateBy="words"
                    delay={120}
                    trigger="load"
                    color="#FF4D6D"
                    className="block mt-1"
                  />
                </h1>
              </div>

              <TextEffect
                per="word"
                preset="fade-in-blur"
                delay={0.25}
                className="text-base sm:text-lg text-[#A1A1AA] max-w-xl leading-relaxed"
              >
                Unlock the voice of your customers with intelligent sentiment analysis powered by Machine
                Learning. Trained on 40,000 real Amazon product reviews using TF-IDF & Logistic Regression.
              </TextEffect>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Magnet padding={70} magnetStrength={3}>
                  <Link
                    to="/analyze"
                    className="relative inline-flex items-center gap-2.5 rounded-xl bg-[#E50935] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_0_32px_-6px_rgba(229,9,53,0.8)] hover:bg-[#ff1947] transition"
                  >
                    Analyze a Review
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </Magnet>

                <Magnet padding={70} magnetStrength={3}>
                  <a
                    href="#how-it-works"
                    className="inline-flex items-center gap-2 rounded-xl border border-[#292929] bg-[#121212]/90 px-6 py-3.5 text-sm font-semibold text-[#F5F5F5] hover:border-[#E50935]/60 hover:bg-[#18181b] transition"
                  >
                    Explore the Technology
                  </a>
                </Magnet>
              </div>

              {/* Real Verified Snapshot Strip */}
              <div className="grid grid-cols-3 gap-4 border-t border-[#292929] pt-6 max-w-lg">
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                    Corpus Sample
                  </div>
                  <div className="font-display text-2xl font-bold text-[#F5F5F5] mt-0.5">
                    {metrics?.preprocessing?.final_cleaned_rows
                      ? `${metrics.preprocessing.final_cleaned_rows.toLocaleString()}`
                      : '40,000'}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                    Test Accuracy
                  </div>
                  <div className="font-display text-2xl font-bold text-[#FF4D6D] mt-0.5">
                    {evalData ? `${(evalData.accuracy * 100).toFixed(2)}%` : '—'}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                    TF-IDF Vocab
                  </div>
                  <div className="font-display text-2xl font-bold text-[#F5F5F5] mt-0.5">
                    {metrics?.feature_extraction?.actual_vocabulary_size
                      ? metrics.feature_extraction.actual_vocabulary_size.toLocaleString()
                      : '10,000'}
                  </div>
                </div>
              </div>
            </div>

            <motion.div style={{ y: heroVisualY }} className="lg:col-span-6">
              <HeroVisualization />
            </motion.div>
          </div>
        </div>
      </section>

      {/* SECTION 2: LIVE SENTIMENT PREVIEW (CONNECTED TO REAL MODEL) */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 border-b border-[#292929]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF4D6D]">
              02 / Live Model Inference Preview
            </span>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#F5F5F5]">
              Real Predictions on Unseen Reviews
            </h2>
            <p className="mt-2 text-sm text-[#A1A1AA] max-w-2xl">
              Every card below is classified in real time by the serialized Scikit-learn pipeline via{' '}
              <code className="text-[#FF4D6D]">POST /api/predict/batch</code> — including tricky negation
              phrases.
            </p>
          </div>
          <button
            type="button"
            onClick={loadLivePreview}
            disabled={previewLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-[#292929] bg-[#121212] px-4 py-2 text-xs font-mono text-[#F5F5F5] hover:border-[#E50935]/60 transition self-start cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#E50935] ${previewLoading ? 'animate-spin' : ''}`} />
            Re-Run Live Inference
          </button>
        </div>

        {previewError ? (
          <BackendStatusBanner error={previewError} onRetry={loadLivePreview} />
        ) : previewLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[1, 2, 3, 4].map((idx) => (
              <div key={idx} className="h-36 rounded-2xl border border-[#292929] bg-[#121212] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {previewResults.map((item) => {
              const isPos = item.sentiment === 'POSITIVE';
              return (
                <SpotlightCard
                  key={item.index}
                  spotlightColor={isPos ? '#22C55E' : '#E50935'}
                  className="border border-[#292929] bg-[#121212]"
                >
                  <div className="relative z-10 space-y-4">
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-mono font-bold ${
                          isPos
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-[#E50935]/15 text-[#FF4D6D] border border-[#E50935]/40'
                        }`}
                      >
                        {isPos ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                        {item.sentiment}
                      </span>
                      <span className="font-mono text-xs text-[#A1A1AA]">
                        POS {(item.positive_probability * 100).toFixed(1)}% · NEG{' '}
                        {(item.negative_probability * 100).toFixed(1)}%
                      </span>
                    </div>
                    <p className="text-sm text-[#F5F5F5] leading-relaxed">"{item.review_text}"</p>
                    <div className="h-1.5 w-full rounded-full bg-[#1e1e22] overflow-hidden flex">
                      <div
                        className="h-full bg-emerald-400"
                        style={{ width: `${(item.positive_probability * 100).toFixed(1)}%` }}
                      />
                      <div
                        className="h-full bg-[#E50935]"
                        style={{ width: `${(item.negative_probability * 100).toFixed(1)}%` }}
                      />
                    </div>
                  </div>
                </SpotlightCard>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 3: HOW IT WORKS */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 border-b border-[#292929]">
        <div className="mb-12 max-w-2xl">
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF4D6D]">
            03 / End-to-End NLP Architecture
          </span>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#F5F5F5]">
            How VANTA SENSE Transforms Raw Text Into Insight
          </h2>
          <p className="mt-2 text-sm text-[#A1A1AA]">
            A leakage-free supervised Scikit-learn pipeline executing deterministic normalization, sparse TF-IDF
            encoding, and calibrated linear classification.
          </p>
        </div>

        <ReviewWorkflowDiagram />
      </section>

      {/* SECTION 4: FEATURES */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 border-b border-[#292929]">
        <div className="mb-12 max-w-2xl">
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF4D6D]">
            04 / Platform Capabilities
          </span>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#F5F5F5]">
            Engineered for Real-World Sentiment Intelligence
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <motion.div
                key={feat.title}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: idx * 0.05 }}
              >
                <SpotlightCard spotlightColor="#E50935" className="h-full border border-[#292929]">
                  <div className="relative z-10 space-y-3">
                    <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#E50935]/40 bg-[#E50935]/10 text-[#FF4D6D]">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#F5F5F5]">{feat.title}</h3>
                    <p className="text-sm leading-relaxed text-[#A1A1AA]">{feat.description}</p>
                  </div>
                </SpotlightCard>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* SECTION 5: MODEL PERFORMANCE (REAL MEASURED METRICS) */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 border-b border-[#292929]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF4D6D]">
              05 / Measured Benchmark Telemetry
            </span>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#F5F5F5]">
              Verified Evaluation on Held-Out Test Data
            </h2>
            <p className="mt-2 text-sm text-[#A1A1AA] max-w-2xl">
              Live metrics loaded from <code className="text-[#FF4D6D]">GET /api/model/metrics</code> on{' '}
              {metrics?.split?.test_size?.toLocaleString() || '8,000'} unseen Amazon Polarity reviews (stratified
              80:20 split).
            </p>
          </div>
          <Link
            to="/model-info"
            className="inline-flex items-center gap-2 rounded-lg border border-[#292929] bg-[#121212] px-4 py-2.5 text-xs font-semibold text-[#F5F5F5] hover:border-[#E50935]/60 transition self-start"
          >
            Inspect Full Model Report
            <ArrowRight className="w-3.5 h-3.5 text-[#E50935]" />
          </Link>
        </div>

        {metricsError ? (
          <BackendStatusBanner error={metricsError} onRetry={refreshMetrics} />
        ) : metricsLoading || !evalData ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[1, 2, 3, 4].map((k) => (
              <div key={k} className="h-32 rounded-2xl border border-[#292929] bg-[#121212] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Test Accuracy', value: evalData.accuracy * 100, sub: 'Overall correct predictions' },
              { label: 'Macro Precision', value: evalData.precision * 100, sub: 'Positive & negative precision' },
              { label: 'Macro Recall', value: evalData.recall * 100, sub: 'True class sensitivity' },
              { label: 'Macro F1-Score', value: evalData.f1_score * 100, sub: 'Harmonic mean of P & R' },
            ].map((item) => (
              <div
                key={item.label}
                className="relative rounded-2xl border border-[#292929] bg-[#121212] p-6 overflow-hidden"
              >
                <div className="font-mono text-xs uppercase tracking-widest text-[#A1A1AA]">{item.label}</div>
                <div className="mt-3 font-display text-4xl font-extrabold text-[#F5F5F5]">
                  <CountUp to={Number(item.value.toFixed(2))} decimals={2} suffix="%" duration={1.4} />
                </div>
                <div className="mt-2 text-xs text-[#A1A1AA]">{item.sub}</div>
                <div className="mt-4 h-1 w-full rounded-full bg-[#1e1e22] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#E50935] to-[#FF4D6D]"
                    style={{ width: `${Math.min(100, item.value)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SECTION 6: INTERACTIVE DEMO */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 border-b border-[#292929]">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF4D6D]">
              06 / Interactive Live Classifier
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F5]">
              Test the Trained Model Right Here
            </h2>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              Type any Amazon product review below. Your text is sent directly to the FastAPI backend, cleaned,
              vectorized into TF-IDF features, and scored by the trained Logistic Regression classifier.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() =>
                  setDemoText(
                    'Exceeded all expectations! Fast heating, stainless interior, and brews consistently rich espresso every morning.'
                  )
                }
                className="rounded-lg border border-[#292929] bg-[#121212] px-3 py-1.5 text-xs font-mono text-[#A1A1AA] hover:text-white hover:border-emerald-500/50 transition cursor-pointer"
              >
                + Positive Sample
              </button>
              <button
                type="button"
                onClick={() =>
                  setDemoText(
                    'Do not waste your money. It was not durable at all, stopped charging after four days, and felt cheaply built.'
                  )
                }
                className="rounded-lg border border-[#292929] bg-[#121212] px-3 py-1.5 text-xs font-mono text-[#A1A1AA] hover:text-white hover:border-[#E50935]/50 transition cursor-pointer"
              >
                - Negation Sample
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <form
              onSubmit={handleDemoSubmit}
              className="relative rounded-2xl border border-[#292929] bg-[#121212] p-5 sm:p-6"
            >
              <BorderTrail size={72} />
              <label htmlFor="landing-demo-input" className="block font-mono text-xs uppercase tracking-widest text-[#A1A1AA] mb-2">
                Product Review Text
              </label>
              <textarea
                id="landing-demo-input"
                rows={4}
                value={demoText}
                onChange={(e) => setDemoText(e.target.value)}
                placeholder="Write or paste an Amazon product review..."
                className="w-full rounded-xl border border-[#292929] bg-[#080808] p-4 text-sm text-[#F5F5F5] placeholder-[#A1A1AA]/50 focus:border-[#E50935] focus:outline-none transition resize-y"
              />
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-xs text-[#A1A1AA]">{demoText.length.toLocaleString()} characters</span>
                <button
                  type="submit"
                  disabled={demoLoading}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#E50935] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#ff1947] transition disabled:opacity-60 cursor-pointer"
                >
                  {demoLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  {demoLoading ? 'Running ML Model...' : 'Classify Sentiment'}
                </button>
              </div>
            </form>

            {demoError && <BackendStatusBanner error={demoError} />}
            {demoResult && <SentimentResultCard result={demoResult} />}
          </div>
        </div>
      </section>

      {/* SECTION 7: TECHNOLOGY STACK */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 border-b border-[#292929]">
        <div className="mb-10 text-center max-w-2xl mx-auto">
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF4D6D]">
            07 / Production Architecture
          </span>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#F5F5F5]">
            Built With Proven ML & Web Engineering Tools
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {TECH_STACK.map((item) => (
            <div
              key={item.name}
              className="rounded-2xl border border-[#292929] bg-[#121212] p-5 hover:border-[#E50935]/50 transition"
            >
              <div className="flex items-center gap-2 font-display text-base font-bold text-[#F5F5F5]">
                <Cpu className="w-4 h-4 text-[#E50935]" />
                {item.name}
              </div>
              <p className="mt-1.5 font-mono text-xs text-[#A1A1AA]">{item.role}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 8: FINAL CTA */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl border border-[#E50935]/40 bg-[#121212] px-6 py-14 sm:px-12 text-center overflow-hidden">
          <GlowEffect colors={['#E50935', '#FF4D6D', '#4A0413']} mode="breathe" blur="stronger" className="opacity-30" />
          <div className="relative z-10 mx-auto max-w-2xl space-y-5">
            <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-[#F5F5F5] leading-tight">
              Ready to Decode Customer Sentiment at Scale?
            </h2>
            <p className="text-sm sm:text-base text-[#A1A1AA]">
              Analyze individual Amazon product reviews in milliseconds or upload entire CSV review feeds for
              instant batch classification and downloadable reports.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-3">
              <Magnet padding={60} magnetStrength={3}>
                <Link
                  to="/analyze"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#E50935] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_0_28px_-6px_rgba(229,9,53,0.85)] hover:bg-[#ff1947] transition"
                >
                  Open Sentiment Analyzer
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </Magnet>
              <Link
                to="/batch"
                className="inline-flex items-center gap-2 rounded-xl border border-[#292929] bg-[#080808] px-6 py-3.5 text-sm font-semibold text-[#F5F5F5] hover:border-[#E50935]/60 transition"
              >
                <Upload className="w-4 h-4 text-[#FF4D6D]" />
                Upload Batch CSV
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
