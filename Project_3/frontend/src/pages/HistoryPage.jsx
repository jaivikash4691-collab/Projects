import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  History as HistoryIcon,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { BackendStatusBanner } from '@/components/BackendStatusBanner';
import { clearHistory, extractApiError, fetchHistory } from '@/services/api';

export function HistoryPage() {
  const [data, setData] = useState(null);
  const [sentimentFilter, setSentimentFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchHistory({ sentiment: sentimentFilter, search, limit: 250 });
      setData(res);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [sentimentFilter, search]);

  useEffect(() => {
    const timer = window.setTimeout(loadHistory, 150);
    return () => window.clearTimeout(timer);
  }, [loadHistory]);

  const handleClear = async () => {
    setClearing(true);
    setError(null);
    try {
      await clearHistory();
      await loadHistory();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setClearing(false);
    }
  };

  const items = data?.items || [];
  const stats = data?.stats;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF4D6D]">
            Persistent Audit Log (SQLite)
          </span>
          <h1 className="mt-2 font-display text-3xl sm:text-5xl font-bold text-[#F5F5F5]">
            Prediction History
          </h1>
          <p className="mt-2 text-sm text-[#A1A1AA] max-w-2xl">
            Search, filter, and review past product review classifications made in this application.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start">
          <button
            type="button"
            onClick={loadHistory}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-[#292929] bg-[#121212] px-4 py-2.5 text-xs font-mono text-[#F5F5F5] hover:border-[#E50935]/60 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#E50935] ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleClear}
            disabled={clearing || !stats?.total_analyzed}
            data-testid="clear-history-btn"
            className="inline-flex items-center gap-2 rounded-xl border border-[#E50935]/50 bg-[#E50935]/15 px-4 py-2.5 text-xs font-semibold text-[#FF4D6D] hover:bg-[#E50935] hover:text-white transition disabled:opacity-40 cursor-pointer"
          >
            {clearing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
            Clear History
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="rounded-2xl border border-[#292929] bg-[#121212] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {['ALL', 'POSITIVE', 'NEGATIVE'].map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setSentimentFilter(opt)}
              className={`rounded-lg px-3.5 py-1.5 font-mono text-xs transition cursor-pointer ${
                sentimentFilter === opt
                  ? 'bg-[#E50935] text-white'
                  : 'border border-[#292929] bg-[#080808] text-[#A1A1AA] hover:text-white'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search analyzed reviews..."
            aria-label="Search analyzed reviews"
            className="w-full rounded-xl border border-[#292929] bg-[#080808] pl-9 pr-3 py-2 text-xs text-[#F5F5F5] placeholder-[#A1A1AA]/50 focus:border-[#E50935] focus:outline-none"
          />
        </div>
      </div>

      {stats && (
        <div className="flex flex-wrap gap-4 font-mono text-xs text-[#A1A1AA]">
          <span>Total Stored: <strong className="text-[#F5F5F5]">{stats.total_analyzed}</strong></span>
          <span>Positive: <strong className="text-emerald-400">{stats.positive_count}</strong></span>
          <span>Negative: <strong className="text-[#FF4D6D]">{stats.negative_count}</strong></span>
          <span>Showing Matching: <strong className="text-[#F5F5F5]">{data?.total_matching ?? items.length}</strong></span>
        </div>
      )}

      {error && <BackendStatusBanner error={error} onRetry={loadHistory} />}

      {loading && !data ? (
        <div className="rounded-2xl border border-[#292929] bg-[#121212] p-12 text-center text-xs font-mono text-[#A1A1AA]">
          <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#E50935]" />
          Loading prediction history...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#292929] bg-[#121212] p-12 text-center space-y-2">
          <HistoryIcon className="w-8 h-8 text-[#E50935] mx-auto" />
          <h3 className="font-display text-lg font-bold text-[#F5F5F5]">No Prediction History Found</h3>
          <p className="text-xs text-[#A1A1AA]">
            Run an analysis on the Sentiment Analyzer or Batch CSV Analyzer to log predictions here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isPos = item.sentiment === 'POSITIVE';
            return (
              <div
                key={item.id}
                data-testid="history-item"
                className="rounded-2xl border border-[#292929] bg-[#121212] p-5 flex flex-col gap-3 hover:border-[#E50935]/40 transition"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 font-mono text-xs font-bold ${
                        isPos
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : 'bg-[#E50935]/15 text-[#FF4D6D] border border-[#E50935]/40'
                      }`}
                    >
                      {isPos ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                      {item.sentiment}
                    </span>
                    <span className="rounded border border-[#292929] bg-[#080808] px-2 py-0.5 font-mono text-[10px] text-[#A1A1AA]">
                      {item.source}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 font-mono text-[11px] text-[#A1A1AA]">
                    <span className="text-emerald-400">POS {(item.positive_probability * 100).toFixed(2)}%</span>
                    <span className="text-[#FF4D6D]">NEG {(item.negative_probability * 100).toFixed(2)}%</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(item.created_at).toLocaleString()}
                    </span>
                  </div>
                </div>
                <p className="text-sm text-[#F5F5F5] leading-relaxed">{item.review_text}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
