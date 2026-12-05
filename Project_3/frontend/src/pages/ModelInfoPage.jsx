import { CheckCircle2, Cpu, Database, GitBranch, Layers, RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ReviewWorkflowDiagram } from '@/components/ReviewWorkflowDiagram';
import { BackendStatusBanner } from '@/components/BackendStatusBanner';
import { useModelData } from '@/hooks/useModelData';
import { getReportPlotUrl } from '@/services/api';

const EDUCATIONAL_TOPICS = [
  {
    num: '01',
    title: 'Dataset Acquisition & Label Integrity',
    body: 'Trained on a balanced 40,000-review sample streamed from fancyzhx/amazon_polarity (Apache-2.0, derived from McAuley & Leskovec RecSys 2013 and Zhang, Zhao & LeCun NIPS 2015). Labels are strictly binary: 1–2 stars map to NEGATIVE (0) and 4–5 stars map to POSITIVE (1); 3-star neutral reviews were excluded upstream so labels are never silently invented.',
  },
  {
    num: '02',
    title: 'Text Preprocessing Pipeline',
    body: 'Raw review titles and bodies are combined, HTML entities unescaped, HTML tags and URLs stripped, text lowercased, and whitespace normalized. Crucially, negation words such as "not", "never", "no", and "don\'t" are intentionally preserved because removing them flips negative reviews into false positives.',
  },
  {
    num: '03',
    title: 'TF-IDF Feature Extraction',
    body: 'TfidfVectorizer transforms text into a 10,000-feature sparse numerical matrix across unigrams and bigrams (1, 2) with min_df=3, max_df=0.90, and sublinear_tf=True. Common words across nearly all reviews get down-weighted via inverse document frequency, while sentiment phrases like "not worth" and "exceeded expectations" stand out.',
  },
  {
    num: '04',
    title: 'Stratified 80:20 Split & Zero Leakage',
    body: 'Before TF-IDF vocabulary or IDF weights are computed, the cleaned corpus is partitioned using stratified 80:20 train_test_split (random_state=42). TfidfVectorizer is fitted exclusively inside the training pipeline on the 80% training split so test reviews remain strictly unseen.',
  },
  {
    num: '05',
    title: 'Logistic Regression Classifier',
    body: 'Logistic Regression learns a signed weight w_i for each TF-IDF unigram/bigram and optimizes L2-regularized cross-entropy loss (C=1.0, lbfgs, max_iter=1000). Passing linear log-odds through the sigmoid function yields calibrated P(POSITIVE) and P(NEGATIVE) probabilities.',
  },
  {
    num: '06',
    title: 'Benchmark Comparison & Selection',
    body: 'Alongside Logistic Regression, we trained Multinomial Naive Bayes and Calibrated Linear SVC on the identical split. Logistic Regression is deployed as the primary pipeline due to its competitive 90.79% accuracy, native well-calibrated log-odds probabilities, and direct token-level weight interpretability.',
  },
  {
    num: '07',
    title: 'Evaluation Metrics & Confusion Matrix',
    body: 'Evaluated on the 8,000 held-out test reviews using Accuracy, Macro Precision, Macro Recall, Macro F1-score, ROC-AUC, and a 2×2 Confusion Matrix separating true negatives, false positives, false negatives, and true positives.',
  },
  {
    num: '08',
    title: 'Serialization & Production Inference',
    body: 'The fitted TfidfVectorizer + LogisticRegression Scikit-learn Pipeline is serialized with Joblib (sentiment_model.joblib) and loaded once during FastAPI startup—guaranteeing deterministic millisecond inference without retraining per request.',
  },
];

export function ModelInfoPage() {
  const { metrics, modelInfo, loading, error, refresh } = useModelData();

  const ev = metrics?.evaluation;
  const cm = ev?.confusion_matrix;
  const report = ev?.classification_report;
  const topPos = (metrics?.top_features?.positive || []).slice(0, 10);
  const topNeg = (metrics?.top_features?.negative || []).slice(0, 10).map((d) => ({
    ...d,
    absWeight: Math.abs(d.weight),
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-14">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF4D6D]">
            Machine Learning Architecture & Verification
          </span>
          <h1 className="mt-2 font-display text-3xl sm:text-5xl font-bold text-[#F5F5F5]">
            Model Information
          </h1>
          <p className="mt-2 text-sm text-[#A1A1AA] max-w-2xl">
            Complete technical breakdown of the supervised Amazon review sentiment pipeline, hyperparameters,
            learned TF-IDF weights, and real held-out test metrics.
          </p>
        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-[#292929] bg-[#121212] px-4 py-2.5 text-xs font-mono text-[#F5F5F5] hover:border-[#E50935]/60 transition self-start cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#E50935] ${loading ? 'animate-spin' : ''}`} />
          Reload Model Report
        </button>
      </div>

      {error && <BackendStatusBanner error={error} onRetry={refresh} />}

      {/* Animated Workflow Diagram */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#F5F5F5] flex items-center gap-2">
          <GitBranch className="w-5 h-5 text-[#E50935]" />
          Live Inference Pipeline Flow
        </h2>
        <ReviewWorkflowDiagram />
      </section>

      {/* 8 Educational Concept Cards */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#F5F5F5] flex items-center gap-2">
          <Layers className="w-5 h-5 text-[#FF4D6D]" />
          How the Machine Learning Pipeline Works
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {EDUCATIONAL_TOPICS.map((topic) => (
            <div
              key={topic.num}
              className="rounded-2xl border border-[#292929] bg-[#121212] p-6 space-y-2 hover:border-[#E50935]/40 transition"
            >
              <div className="font-mono text-xs font-bold text-[#FF4D6D]">CONCEPT {topic.num}</div>
              <h3 className="font-display text-lg font-bold text-[#F5F5F5]">{topic.title}</h3>
              <p className="text-xs sm:text-sm leading-relaxed text-[#A1A1AA]">{topic.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Real Measured Metrics + Confusion Matrix + Classification Report */}
      {metrics && ev && (
        <>
          {/* Training Configuration & Dataset Provenance */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6 rounded-2xl border border-[#292929] bg-[#121212] p-6 space-y-4">
              <div className="flex items-center gap-2 font-display text-lg font-bold text-[#F5F5F5]">
                <Cpu className="w-5 h-5 text-[#E50935]" />
                Actual Training Configuration
              </div>
              <dl className="grid grid-cols-2 gap-3 text-xs font-mono">
                <div className="rounded-xl border border-[#292929] bg-[#080808] p-3">
                  <dt className="text-[#A1A1AA]">Deployed Classifier</dt>
                  <dd className="mt-1 text-[#F5F5F5] font-semibold">{metrics.deployed_model_name}</dd>
                </div>
                <div className="rounded-xl border border-[#292929] bg-[#080808] p-3">
                  <dt className="text-[#A1A1AA]">Scikit-learn / Python</dt>
                  <dd className="mt-1 text-[#F5F5F5] font-semibold">
                    {metrics.environment.scikit_learn_version} / {metrics.environment.python_version}
                  </dd>
                </div>
                <div className="rounded-xl border border-[#292929] bg-[#080808] p-3">
                  <dt className="text-[#A1A1AA]">TF-IDF Max Features</dt>
                  <dd className="mt-1 text-[#F5F5F5] font-semibold">
                    {metrics.feature_extraction.max_features.toLocaleString()} (actual:{' '}
                    {metrics.feature_extraction.actual_vocabulary_size.toLocaleString()})
                  </dd>
                </div>
                <div className="rounded-xl border border-[#292929] bg-[#080808] p-3">
                  <dt className="text-[#A1A1AA]">N-Gram Range & DF</dt>
                  <dd className="mt-1 text-[#F5F5F5] font-semibold">
                    ({metrics.feature_extraction.ngram_range.join(', ')}) · min_df={metrics.feature_extraction.min_df} · max_df={metrics.feature_extraction.max_df}
                  </dd>
                </div>
                <div className="rounded-xl border border-[#292929] bg-[#080808] p-3">
                  <dt className="text-[#A1A1AA]">Train / Test Split</dt>
                  <dd className="mt-1 text-[#F5F5F5] font-semibold">
                    {metrics.split.train_size.toLocaleString()} / {metrics.split.test_size.toLocaleString()} (seed={metrics.split.random_state})
                  </dd>
                </div>
                <div className="rounded-xl border border-[#292929] bg-[#080808] p-3">
                  <dt className="text-[#A1A1AA]">Serialized Pipeline</dt>
                  <dd className="mt-1 text-[#F5F5F5] font-semibold">
                    {metrics.artifacts.model_size_mb} MB (Joblib)
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-6 rounded-2xl border border-[#292929] bg-[#121212] p-6 space-y-4">
              <div className="flex items-center gap-2 font-display text-lg font-bold text-[#F5F5F5]">
                <Database className="w-5 h-5 text-[#FF4D6D]" />
                Dataset & Preprocessing Summary
              </div>
              <div className="space-y-2 text-xs text-[#A1A1AA] leading-relaxed">
                <p>
                  <strong className="text-[#F5F5F5]">Source:</strong> {metrics.dataset.dataset_name} ({metrics.dataset.license})
                </p>
                <p>
                  <strong className="text-[#F5F5F5]">Sampling:</strong> {metrics.dataset.sampling_method}
                </p>
                <p>
                  <strong className="text-[#F5F5F5]">Cleaning Audit:</strong> Started with{' '}
                  {metrics.preprocessing.initial_rows.toLocaleString()} reviews → removed{' '}
                  {metrics.preprocessing.duplicate_reviews_removed} duplicate(s) &{' '}
                  {metrics.preprocessing.class_balance_trim_removed} balance trim →{' '}
                  {metrics.preprocessing.final_cleaned_rows.toLocaleString()} balanced reviews (
                  {metrics.preprocessing.final_class_distribution.NEGATIVE.toLocaleString()} NEG /{' '}
                  {metrics.preprocessing.final_class_distribution.POSITIVE.toLocaleString()} POS).
                </p>
                <p>
                  <strong className="text-[#F5F5F5]">Negation Retention:</strong>{' '}
                  {metrics.preprocessing.quality_metrics.reviews_with_preserved_negations.toLocaleString()} reviews
                  retain explicit negation terms ({metrics.preprocessing.quality_metrics.preserved_negation_examples.slice(0, 6).join(', ')}).
                </p>
              </div>
            </div>
          </section>

          {/* Headline Evaluation Metrics */}
          <section className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            {[
              { label: 'Accuracy', value: `${(ev.accuracy * 100).toFixed(2)}%` },
              { label: 'Precision (Macro)', value: `${(ev.precision * 100).toFixed(2)}%` },
              { label: 'Recall (Macro)', value: `${(ev.recall * 100).toFixed(2)}%` },
              { label: 'F1-Score (Macro)', value: `${(ev.f1_score * 100).toFixed(2)}%` },
              { label: 'ROC-AUC', value: `${(ev.roc_auc * 100).toFixed(2)}%` },
            ].map((stat) => (
              <div key={stat.label} className="rounded-2xl border border-[#292929] bg-[#121212] p-5">
                <div className="font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">{stat.label}</div>
                <div
                  data-testid={`metric-${stat.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                  className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-[#F5F5F5]"
                >
                  {stat.value}
                </div>
              </div>
            ))}
          </section>

          {/* Confusion Matrix & Classification Report */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Interactive Confusion Matrix */}
            <div className="lg:col-span-5 rounded-2xl border border-[#292929] bg-[#121212] p-6 space-y-4">
              <h3 className="font-display text-lg font-bold text-[#F5F5F5]">
                Confusion Matrix (Test N = {metrics.split.test_size.toLocaleString()})
              </h3>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-5">
                  <div className="font-mono text-[10px] uppercase text-emerald-400">True Negative (TN)</div>
                  <div data-testid="cm-tn" className="mt-1 font-display text-3xl font-bold text-[#F5F5F5]">
                    {cm.tn.toLocaleString()}
                  </div>
                  <div className="mt-1 text-[11px] text-[#A1A1AA]">Actual NEG → Pred NEG</div>
                </div>
                <div className="rounded-xl border border-[#E50935]/40 bg-[#2a0710]/30 p-5">
                  <div className="font-mono text-[10px] uppercase text-[#FF4D6D]">False Positive (FP)</div>
                  <div data-testid="cm-fp" className="mt-1 font-display text-3xl font-bold text-[#F5F5F5]">
                    {cm.fp.toLocaleString()}
                  </div>
                  <div className="mt-1 text-[11px] text-[#A1A1AA]">Actual NEG → Pred POS</div>
                </div>
                <div className="rounded-xl border border-[#E50935]/40 bg-[#2a0710]/30 p-5">
                  <div className="font-mono text-[10px] uppercase text-[#FF4D6D]">False Negative (FN)</div>
                  <div data-testid="cm-fn" className="mt-1 font-display text-3xl font-bold text-[#F5F5F5]">
                    {cm.fn.toLocaleString()}
                  </div>
                  <div className="mt-1 text-[11px] text-[#A1A1AA]">Actual POS → Pred NEG</div>
                </div>
                <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-5">
                  <div className="font-mono text-[10px] uppercase text-emerald-400">True Positive (TP)</div>
                  <div data-testid="cm-tp" className="mt-1 font-display text-3xl font-bold text-[#F5F5F5]">
                    {cm.tp.toLocaleString()}
                  </div>
                  <div className="mt-1 text-[11px] text-[#A1A1AA]">Actual POS → Pred POS</div>
                </div>
              </div>
            </div>

            {/* Classification Report Table */}
            <div className="lg:col-span-7 rounded-2xl border border-[#292929] bg-[#121212] p-6 space-y-4">
              <h3 className="font-display text-lg font-bold text-[#F5F5F5]">Classification Report</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse font-mono text-xs">
                  <thead>
                    <tr className="border-b border-[#292929] text-[#A1A1AA]">
                      <th className="py-2.5 pr-4">Class / Average</th>
                      <th className="py-2.5 px-3 text-right">Precision</th>
                      <th className="py-2.5 px-3 text-right">Recall</th>
                      <th className="py-2.5 px-3 text-right">F1-Score</th>
                      <th className="py-2.5 pl-3 text-right">Support</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#292929]/70">
                    {['NEGATIVE', 'POSITIVE', 'macro avg', 'weighted avg'].map((rowKey) => {
                      const row = report[rowKey];
                      if (!row) return null;
                      return (
                        <tr key={rowKey} className="hover:bg-[#18181b]">
                          <td className="py-3 pr-4 font-semibold text-[#F5F5F5]">{rowKey}</td>
                          <td className="py-3 px-3 text-right text-[#F5F5F5]">{(row.precision * 100).toFixed(2)}%</td>
                          <td className="py-3 px-3 text-right text-[#F5F5F5]">{(row.recall * 100).toFixed(2)}%</td>
                          <td className="py-3 px-3 text-right text-[#FF4D6D]">{(row['f1-score'] * 100).toFixed(2)}%</td>
                          <td className="py-3 pl-3 text-right text-[#A1A1AA]">{Math.round(row.support).toLocaleString()}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Model Comparison Table */}
              <div className="pt-4 border-t border-[#292929]">
                <h4 className="font-display text-sm font-bold text-[#F5F5F5] mb-3">
                  Multi-Classifier Benchmark Table
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse font-mono text-xs">
                    <thead>
                      <tr className="border-b border-[#292929] text-[#A1A1AA]">
                        <th className="py-2 pr-3">Model</th>
                        <th className="py-2 px-2 text-right">Accuracy</th>
                        <th className="py-2 px-2 text-right">F1</th>
                        <th className="py-2 px-2 text-right">ROC-AUC</th>
                        <th className="py-2 pl-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#292929]/70">
                      {metrics.model_comparison.map((m) => (
                        <tr key={m.model_key}>
                          <td className="py-2.5 pr-3 text-[#F5F5F5]">{m.display_name}</td>
                          <td className="py-2.5 px-2 text-right">{(m.accuracy * 100).toFixed(2)}%</td>
                          <td className="py-2.5 px-2 text-right">{(m.f1_score * 100).toFixed(2)}%</td>
                          <td className="py-2.5 px-2 text-right">{(m.roc_auc * 100).toFixed(2)}%</td>
                          <td className="py-2.5 pl-2 text-right">
                            {m.is_deployed ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-400">
                                <CheckCircle2 className="w-3 h-3" /> DEPLOYED
                              </span>
                            ) : (
                              <span className="text-[#A1A1AA]">BENCHMARK</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>

          {/* Learned Positive & Negative TF-IDF Feature Coefficients */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#292929] bg-[#121212] p-6">
              <h3 className="font-display text-base font-bold text-emerald-400 mb-1">
                Top Learned Positive N-Grams (LogisticRegression coef_)
              </h3>
              <p className="text-xs text-[#A1A1AA] mb-4">Highest positive log-odds feature weights</p>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topPos} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#292929" />
                    <XAxis type="number" stroke="#A1A1AA" fontSize={11} />
                    <YAxis type="category" dataKey="term" stroke="#F5F5F5" fontSize={11} width={95} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#080808',
                        borderColor: '#292929',
                        color: '#F5F5F5',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="weight" fill="#22C55E" barSize={14} animationDuration={500} radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-[#292929] bg-[#121212] p-6">
              <h3 className="font-display text-base font-bold text-[#FF4D6D] mb-1">
                Top Learned Negative N-Grams (Notice Preserved Negations)
              </h3>
              <p className="text-xs text-[#A1A1AA] mb-4">Magnitude of negative log-odds feature weights</p>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topNeg} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#292929" />
                    <XAxis type="number" stroke="#A1A1AA" fontSize={11} />
                    <YAxis type="category" dataKey="term" stroke="#F5F5F5" fontSize={11} width={95} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#080808',
                        borderColor: '#292929',
                        color: '#F5F5F5',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="absWeight" name="|weight|" fill="#E50935" barSize={14} animationDuration={500} radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Generated Matplotlib Evaluation Artifacts */}
          {modelInfo?.artifacts?.plots && (
            <section className="space-y-4">
              <h3 className="font-display text-xl font-bold text-[#F5F5F5]">
                Training Report Figures (Generated by evaluate.py)
              </h3>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                {['confusion_matrix.png', 'class_distribution.png', 'model_comparison.png'].map((plot) => (
                  <div key={plot} className="rounded-2xl border border-[#292929] bg-[#121212] p-4 space-y-2">
                    <div className="font-mono text-xs text-[#A1A1AA]">{plot}</div>
                    <img
                      src={getReportPlotUrl(plot)}
                      alt={plot}
                      className="w-full rounded-xl border border-[#292929] object-contain bg-[#080808]"
                    />
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
