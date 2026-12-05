import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Database,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import CountUp from '@/animations/reactbits/CountUp';
import { BackendStatusBanner } from '@/components/BackendStatusBanner';
import { extractApiError, fetchHistory, fetchModelMetrics } from '@/services/api';

export function AnalyticsPage() {
  const [historyData, setHistoryData] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [hist, m] = await Promise.all([
        fetchHistory({ limit: 15 }),
        fetchModelMetrics(),
      ]);
      setHistoryData(hist);
      setMetrics(m);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetchHistory({ limit: 15 }), fetchModelMetrics()])
      .then(([hist, m]) => {
        if (!active) return;
        setHistoryData(hist);
        setMetrics(m);
        setError(null);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const userStats = historyData?.stats;
  const userPieData = userStats
    ? [
        { name: 'Positive Predictions', value: userStats.positive_count, color: '#22C55E' },
        { name: 'Negative Predictions', value: userStats.negative_count, color: '#E50935' },
      ]
    : [];

  const comparisonChartData = (metrics?.model_comparison || []).map((m) => ({
    name: m.display_name.replace(' (TF-IDF)', ''),
    Accuracy: Number((m.accuracy * 100).toFixed(2)),
    Precision: Number((m.precision * 100).toFixed(2)),
    Recall: Number((m.recall * 100).toFixed(2)),
    'F1-Score': Number((m.f1_score * 100).toFixed(2)),
  }));

  const datasetSplitData = metrics?.split
    ? [
        {
          split: 'Train (80%)',
          Negative: metrics.split.train.NEGATIVE,
          Positive: metrics.split.train.POSITIVE,
        },
        {
          split: 'Test (20%)',
          Negative: metrics.split.test.NEGATIVE,
          Positive: metrics.split.test.POSITIVE,
        },
      ]
    : [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF4D6D]">
            Telemetry & Benchmarks
          </span>
          <h1 className="mt-2 font-display text-3xl sm:text-5xl font-bold text-[#F5F5F5]">
            Analytics Dashboard
          </h1>
          <p className="mt-2 text-sm text-[#A1A1AA] max-w-2xl">
            Live telemetry is strictly separated into three domains: Application User Predictions, Training
            Dataset Statistics, and Held-Out Model Evaluation Metrics.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-[#292929] bg-[#121212] px-4 py-2.5 text-xs font-mono text-[#F5F5F5] hover:border-[#E50935]/60 transition self-start cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#E50935] ${loading ? 'animate-spin' : ''}`} />
          Refresh Analytics
        </button>
      </div>

      {error && <BackendStatusBanner error={error} onRetry={loadAll} />}

      {/* DOMAIN 1: APPLICATION USER PREDICTIONS */}
      <section className="space-y-5">
        <div className="flex items-center justify-between border-b border-[#292929] pb-3">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[#E50935]" />
            <h2 className="font-display text-xl font-bold text-[#F5F5F5]">
              1. Application User Predictions (Live Inference History)
            </h2>
          </div>
          <Link
            to="/history"
            className="inline-flex items-center gap-1 text-xs font-mono text-[#FF4D6D] hover:underline"
          >
            Full History <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#292929] bg-[#121212] p-5">
            <div className="font-mono text-xs uppercase text-[#A1A1AA]">Total User Reviews Analyzed</div>
            <div className="mt-2 font-display text-3xl font-bold text-[#F5F5F5]">
              <CountUp to={userStats?.total_analyzed || 0} duration={0.9} />
            </div>
            <div className="mt-1 text-xs text-[#A1A1AA]">Single + CSV batch submissions</div>
          </div>

          <div className="rounded-2xl border border-emerald-500/30 bg-[#121212] p-5">
            <div className="font-mono text-xs uppercase text-emerald-400">Positive Predictions</div>
            <div className="mt-2 font-display text-3xl font-bold text-emerald-400">
              <CountUp to={userStats?.positive_count || 0} duration={0.9} />
            </div>
            <div className="mt-1 text-xs font-mono text-[#A1A1AA]">
              {userStats ? `${userStats.positive_percentage}% share` : '0% share'}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E50935]/40 bg-[#121212] p-5">
            <div className="font-mono text-xs uppercase text-[#FF4D6D]">Negative Predictions</div>
            <div className="mt-2 font-display text-3xl font-bold text-[#FF4D6D]">
              <CountUp to={userStats?.negative_count || 0} duration={0.9} />
            </div>
            <div className="mt-1 text-xs font-mono text-[#A1A1AA]">
              {userStats ? `${userStats.negative_percentage}% share` : '0% share'}
            </div>
          </div>

          <div className="rounded-2xl border border-[#292929] bg-[#121212] p-5">
            <div className="font-mono text-xs uppercase text-[#A1A1AA]">Avg Positive Probability</div>
            <div className="mt-2 font-display text-3xl font-bold text-[#F5F5F5]">
              {userStats ? `${(userStats.avg_positive_probability * 100).toFixed(1)}%` : '0.0%'}
            </div>
            <div className="mt-1 text-xs text-[#A1A1AA]">Mean P(pos) across user queries</div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* User Prediction Sentiment Distribution */}
          <div className="lg:col-span-5 rounded-2xl border border-[#292929] bg-[#121212] p-6">
            <h3 className="font-display text-base font-bold text-[#F5F5F5] mb-1">
              User Prediction Distribution
            </h3>
            <p className="text-xs text-[#A1A1AA] mb-4">Positive vs. negative splits submitted via this app</p>
            {userStats?.total_analyzed > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={userPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={4}
                    >
                      {userPieData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#080808',
                        borderColor: '#292929',
                        color: '#F5F5F5',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex flex-col items-center justify-center text-center text-xs text-[#A1A1AA] border border-dashed border-[#292929] rounded-xl p-4">
                <Activity className="w-6 h-6 text-[#E50935] mb-2" />
                No user predictions recorded yet. Analyze a review or upload a CSV to populate user telemetry.
              </div>
            )}
          </div>

          {/* Prediction Trends Over Time */}
          <div className="lg:col-span-7 rounded-2xl border border-[#292929] bg-[#121212] p-6">
            <h3 className="font-display text-base font-bold text-[#F5F5F5] mb-1">
              User Prediction Activity Trend
            </h3>
            <p className="text-xs text-[#A1A1AA] mb-4">Daily prediction counts grouped by predicted sentiment</p>
            {userStats?.daily_trend?.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={userStats.daily_trend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#292929" />
                    <XAxis dataKey="date" stroke="#A1A1AA" fontSize={11} />
                    <YAxis stroke="#A1A1AA" fontSize={11} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#080808',
                        borderColor: '#292929',
                        color: '#F5F5F5',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="positive" name="Positive" fill="#22C55E" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="negative" name="Negative" fill="#E50935" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex flex-col items-center justify-center text-center text-xs text-[#A1A1AA] border border-dashed border-[#292929] rounded-xl p-4">
                Daily trend chart will populate as you submit predictions.
              </div>
            )}
          </div>
        </div>

        {/* Recent Analysis History */}
        <div className="rounded-2xl border border-[#292929] bg-[#121212] p-6">
          <h3 className="font-display text-base font-bold text-[#F5F5F5] mb-4">Recent Analysis History</h3>
          {historyData?.items?.length > 0 ? (
            <div className="space-y-2.5">
              {historyData.items.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[#292929] bg-[#080808] px-4 py-3 text-xs"
                >
                  <p className="text-[#F5F5F5] line-clamp-1 max-w-2xl">{item.review_text}</p>
                  <div className="flex items-center gap-3 shrink-0 font-mono">
                    <span className={item.sentiment === 'POSITIVE' ? 'text-emerald-400 font-bold' : 'text-[#FF4D6D] font-bold'}>
                      {item.sentiment}
                    </span>
                    <span className="text-[#A1A1AA]">
                      P(+) {(item.positive_probability * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#A1A1AA]">No user predictions recorded yet.</p>
          )}
        </div>
      </section>

      {/* DOMAIN 2 & 3: TRAINING DATASET STATS vs MODEL EVALUATION METRICS */}
      {metrics && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* DOMAIN 2: DATASET STATISTICS */}
          <section className="lg:col-span-5 rounded-2xl border border-[#292929] bg-[#121212] p-6 space-y-5">
            <div className="flex items-center gap-2.5 border-b border-[#292929] pb-3">
              <Database className="w-5 h-5 text-[#FF4D6D]" />
              <h2 className="font-display text-lg font-bold text-[#F5F5F5]">
                2. Training Dataset Statistics
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-[#292929] bg-[#080808] p-3.5">
                <div className="font-mono text-[#A1A1AA]">Cleaned Corpus</div>
                <div className="mt-1 font-display text-2xl font-bold text-[#F5F5F5]">
                  {metrics.preprocessing.final_cleaned_rows.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl border border-[#292929] bg-[#080808] p-3.5">
                <div className="font-mono text-[#A1A1AA]">Avg Word Count</div>
                <div className="mt-1 font-display text-2xl font-bold text-[#F5F5F5]">
                  {metrics.preprocessing.quality_metrics.avg_word_count}
                </div>
              </div>
              <div className="rounded-xl border border-[#292929] bg-[#080808] p-3.5">
                <div className="font-mono text-[#A1A1AA]">Class Balance</div>
                <div className="mt-1 font-mono text-sm font-bold text-emerald-400">
                  {metrics.preprocessing.final_class_distribution.positive_pct}% /{' '}
                  {metrics.preprocessing.final_class_distribution.negative_pct}%
                </div>
              </div>
              <div className="rounded-xl border border-[#292929] bg-[#080808] p-3.5">
                <div className="font-mono text-[#A1A1AA]">Negations Kept</div>
                <div className="mt-1 font-mono text-sm font-bold text-[#FF4D6D]">
                  {metrics.preprocessing.quality_metrics.reviews_with_preserved_negations.toLocaleString()} rows
                </div>
              </div>
            </div>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={datasetSplitData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#292929" />
                  <XAxis dataKey="split" stroke="#A1A1AA" fontSize={11} />
                  <YAxis stroke="#A1A1AA" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#080808',
                      borderColor: '#292929',
                      color: '#F5F5F5',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Negative" fill="#E50935" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Positive" fill="#22C55E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* DOMAIN 3: MODEL EVALUATION METRICS */}
          <section className="lg:col-span-7 rounded-2xl border border-[#292929] bg-[#121212] p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#292929] pb-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <h2 className="font-display text-lg font-bold text-[#F5F5F5]">
                  3. Held-Out Model Evaluation Metrics ({metrics.split.test_size.toLocaleString()} Test Reviews)
                </h2>
              </div>
              <BarChart3 className="w-4 h-4 text-[#A1A1AA]" />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              {[
                { label: 'Accuracy', val: metrics.evaluation.accuracy },
                { label: 'Precision', val: metrics.evaluation.precision },
                { label: 'Recall', val: metrics.evaluation.recall },
                { label: 'F1-Score', val: metrics.evaluation.f1_score },
                { label: 'ROC-AUC', val: metrics.evaluation.roc_auc },
              ].map((m) => (
                <div key={m.label} className="rounded-xl border border-[#292929] bg-[#080808] p-3">
                  <div className="font-mono text-[10px] uppercase text-[#A1A1AA]">{m.label}</div>
                  <div className="mt-1 font-display text-xl font-bold text-[#F5F5F5]">
                    {(m.val * 100).toFixed(2)}%
                  </div>
                </div>
              ))}
            </div>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#292929" />
                  <XAxis dataKey="name" stroke="#A1A1AA" fontSize={11} />
                  <YAxis domain={[80, 100]} stroke="#A1A1AA" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#080808',
                      borderColor: '#292929',
                      color: '#F5F5F5',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Accuracy" fill="#E50935" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="F1-Score" fill="#FF4D6D" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Precision" fill="#22C55E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
