import { AlertCircle, RefreshCw } from 'lucide-react';

export function BackendStatusBanner({ error, onRetry, title }) {
  if (!error) return null;

  const isConnectionFailure =
    /cannot reach|network error|timed out|failed to fetch|port 8000/i.test(String(error));

  const heading =
    title || (isConnectionFailure ? 'ML Backend Connection Issue' : 'Input Validation Notice');

  return (
    <div
      role="alert"
      className="rounded-xl border border-[#E50935]/40 bg-[#E50935]/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-[#FF4D6D] shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-[#F5F5F5]">{heading}</p>
          <p className="text-xs text-[#A1A1AA] mt-0.5">{error}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E50935]/50 bg-[#121212] px-3 py-1.5 text-xs font-medium text-[#F5F5F5] hover:border-[#E50935] transition shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry Connection
        </button>
      )}
    </div>
  );
}
