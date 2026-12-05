import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Search,
  Upload,
  XCircle,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { BorderTrail } from '@/animations/motion-primitives/BorderTrail';
import { BackendStatusBanner } from '@/components/BackendStatusBanner';
import { analyzeCsvUpload, extractApiError } from '@/services/api';

const MAX_BYTES = 5 * 1024 * 1024;
const AUTO_CANDIDATES = [
  'review_text',
  'review_body',
  'customer_review',
  'review',
  'reviews',
  'content',
  'text',
  'body',
  'comment',
  'comments',
  'feedback',
  'message',
  'description',
  'summary',
  'title',
  'opinion',
];
const SUBSTRING_HINTS = ['review', 'text', 'content', 'comment', 'feedback', 'body', 'opinion'];

const SAMPLE_CSV_TEXT = [
  'review_id,product_category,review_text',
  '1,Headphones,"Absolutely phenomenal soundstage and active noise cancellation. Battery easily lasts a full week."',
  '2,USB Hub,"Stopped working after four days. Every port disconnects randomly and gets dangerously hot."',
  '3,Coffee Maker,"Worth every penny. Brews rich hot espresso in under two minutes and cleaning is effortless."',
  '4,Phone Case,"Cheap brittle plastic that cracked on the first drop. Complete waste of money and does not fit."',
  '5,Keyboard,"Crisp tactile switches and zero flex in the aluminum frame. Best mechanical keyboard under 100 dollars."',
  '6,Vacuum,"Do not buy this. Suction is terrible on carpet and customer support never responded."',
].join('\n');

function parseCsvRow(line) {
  const cols = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"' && inQuotes && line[i + 1] === '"') {
      current += '"';
      i += 1;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      cols.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cols.push(current.trim());
  return cols;
}

function detectBestTextColumn(parsedCols, sampleRows) {
  const lowerMap = new Map(parsedCols.map((c) => [c.toLowerCase(), c]));
  const exact = AUTO_CANDIDATES.find((cand) => lowerMap.has(cand));
  if (exact) return lowerMap.get(exact);

  const hintMatch = parsedCols.find((col) =>
    SUBSTRING_HINTS.some((hint) => col.toLowerCase().includes(hint))
  );
  if (hintMatch) return hintMatch;

  if (sampleRows.length > 0) {
    let bestCol = parsedCols[0] || '';
    let bestAlphaAvg = -1;
    parsedCols.forEach((col, colIdx) => {
      const vals = sampleRows.map((row) => String(row[colIdx] || ''));
      const avgAlpha =
        vals.reduce((acc, val) => acc + (val.match(/[a-zA-Z]/g)?.length || 0), 0) / vals.length;
      if (avgAlpha > bestAlphaAvg) {
        bestAlphaAvg = avgAlpha;
        bestCol = col;
      }
    });
    return bestCol;
  }

  return parsedCols[0] || '';
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function BatchAnalyzerPage() {
  const [file, setFile] = useState(null);
  const [columns, setColumns] = useState([]);
  const [columnPreviews, setColumnPreviews] = useState({});
  const [selectedColumn, setSelectedColumn] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [filterSentiment, setFilterSentiment] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const handleFileSelect = (incomingFile) => {
    setError(null);
    setAnalysis(null);
    if (!incomingFile) return;

    if (!incomingFile.name.toLowerCase().endsWith('.csv')) {
      setError('Invalid file format. Please upload a valid .csv file.');
      setFile(null);
      setColumns([]);
      return;
    }
    if (incomingFile.size === 0) {
      setError('The selected CSV file is empty.');
      setFile(null);
      setColumns([]);
      return;
    }
    if (incomingFile.size > MAX_BYTES) {
      setError('CSV file exceeds maximum 5 MB limit.');
      setFile(null);
      setColumns([]);
      return;
    }

    setFile(incomingFile);

    // Preview CSV header & first rows locally to auto-select the richest review text column.
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || '');
      const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
      if (!lines.length) {
        setError('CSV header row appears to be empty.');
        return;
      }
      const parsedCols = parseCsvRow(lines[0]).filter(Boolean);
      const sampleRows = lines.slice(1, 6).map(parseCsvRow);
      const previews = {};
      parsedCols.forEach((col, idx) => {
        const firstNonEmpty = sampleRows.map((r) => r[idx]).find((v) => v && v.trim().length > 0);
        if (firstNonEmpty) previews[col] = firstNonEmpty.slice(0, 90);
      });
      setColumns(parsedCols);
      setColumnPreviews(previews);
      setSelectedColumn(detectBestTextColumn(parsedCols, sampleRows));
    };
    reader.readAsText(incomingFile.slice(0, 32768));
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Please choose or drop a CSV file first.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await analyzeCsvUpload(file, selectedColumn);
      setAnalysis(data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadSampleCsv = () => {
    const blob = new Blob([SAMPLE_CSV_TEXT], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vanta_sense_sample_reviews.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadResultsCsv = () => {
    if (!analysis?.results?.length) return;
    const header = 'original_review,predicted_sentiment,positive_probability,negative_probability';
    const rows = analysis.results.map((r) =>
      [
        escapeCsvCell(r.review_text),
        escapeCsvCell(r.sentiment),
        r.positive_probability,
        r.negative_probability,
      ].join(',')
    );
    const csvContent = [header, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vanta_sense_predictions_${analysis.filename || 'batch.csv'}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredRows = useMemo(() => {
    if (!analysis?.results) return [];
    return analysis.results.filter((row) => {
      const matchSent = filterSentiment === 'ALL' || row.sentiment === filterSentiment;
      const matchSearch =
        !searchTerm.trim() || row.review_text.toLowerCase().includes(searchTerm.trim().toLowerCase());
      return matchSent && matchSearch;
    });
  }, [analysis, filterSentiment, searchTerm]);

  const pieData = analysis
    ? [
        { name: 'POSITIVE', value: analysis.summary.positive_count, color: '#22C55E' },
        { name: 'NEGATIVE', value: analysis.summary.negative_count, color: '#E50935' },
      ]
    : [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF4D6D]">
            Bulk Vectorized Classification
          </span>
          <h1 className="mt-2 font-display text-3xl sm:text-5xl font-bold text-[#F5F5F5]">
            Batch CSV Analyzer
          </h1>
          <p className="mt-2 text-sm text-[#A1A1AA] max-w-2xl">
            Upload a CSV spreadsheet containing Amazon product reviews. Every row is cleaned and classified by
            the trained Scikit-learn pipeline in one vectorized inference pass.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadSampleCsv}
          className="inline-flex items-center gap-2 rounded-xl border border-[#292929] bg-[#121212] px-4 py-2.5 text-xs font-semibold text-[#F5F5F5] hover:border-[#E50935]/60 transition self-start cursor-pointer"
        >
          <Download className="w-4 h-4 text-[#FF4D6D]" />
          Download Sample CSV
        </button>
      </div>

      {/* Drag and Drop Upload Form */}
      <form onSubmit={handleUploadSubmit} className="space-y-5">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFileSelect(e.dataTransfer.files?.[0]);
          }}
          className={`relative rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center transition ${
            isDragging
              ? 'border-[#E50935] bg-[#E50935]/10'
              : 'border-[#292929] bg-[#121212] hover:border-[#E50935]/50'
          }`}
        >
          <BorderTrail size={85} />
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E50935]/40 bg-[#080808] text-[#FF4D6D] mb-4">
            <Upload className="w-6 h-6" />
          </div>

          <h3 className="font-display text-lg font-bold text-[#F5F5F5]">
            {file ? file.name : 'Drag & drop your CSV review dataset'}
          </h3>
          <p className="mt-1 text-xs text-[#A1A1AA]">
            {file
              ? `${(file.size / 1024).toFixed(1)} KB · Ready for column verification & ML classification`
              : 'Supports .csv files up to 5 MB (max 2,000 review rows per batch)'}
          </p>

          <label className="mt-5 inline-flex items-center gap-2 rounded-xl border border-[#292929] bg-[#080808] px-4 py-2 text-xs font-semibold text-[#F5F5F5] hover:border-[#E50935]/60 transition cursor-pointer">
            <FileSpreadsheet className="w-4 h-4 text-[#E50935]" />
            Browse CSV File
            <input
              type="file"
              accept=".csv,text/csv"
              data-testid="csv-file-input"
              onChange={(e) => handleFileSelect(e.target.files?.[0])}
              className="sr-only"
            />
          </label>
        </div>

        {/* Column Selector & Submit */}
        {columns.length > 0 && (
          <div className="rounded-2xl border border-[#292929] bg-[#121212] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <label htmlFor="csv-column-select" className="font-mono text-xs uppercase tracking-wider text-[#A1A1AA]">
                  Review Text Column:
                </label>
                <select
                  id="csv-column-select"
                  value={selectedColumn}
                  onChange={(e) => setSelectedColumn(e.target.value)}
                  className="rounded-lg border border-[#292929] bg-[#080808] px-3 py-2 text-xs font-mono text-[#F5F5F5] focus:border-[#E50935] focus:outline-none"
                >
                  {columns.map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>
              </div>
              {columnPreviews[selectedColumn] && (
                <p className="text-[11px] font-mono text-[#A1A1AA] truncate max-w-xl">
                  Sample: "{columnPreviews[selectedColumn]}"
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              data-testid="run-batch-btn"
              className="inline-flex items-center gap-2 rounded-xl bg-[#E50935] px-6 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_-6px_rgba(229,9,53,0.8)] hover:bg-[#ff1947] transition disabled:opacity-60 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
              {loading ? 'Analyzing CSV Rows...' : 'Run Batch Classification'}
            </button>
          </div>
        )}
      </form>

      {error && <BackendStatusBanner error={error} />}

      {/* Results & Batch Analytics */}
      {analysis && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Summary Metrics */}
            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-[#292929] bg-[#121212] p-5">
                <div className="font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">Total Analyzed</div>
                <div data-testid="batch-total-count" className="mt-2 font-display text-3xl font-bold text-[#F5F5F5]">
                  {analysis.summary.total_reviews.toLocaleString()}
                </div>
                <div className="mt-1 text-[11px] font-mono text-[#A1A1AA]">
                  {analysis.summary.processing_time_ms} ms
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-500/30 bg-[#121212] p-5">
                <div className="font-mono text-[11px] uppercase tracking-wider text-emerald-400">Positive</div>
                <div data-testid="batch-positive-count" className="mt-2 font-display text-3xl font-bold text-emerald-400">
                  {analysis.summary.positive_count.toLocaleString()}
                </div>
                <div className="mt-1 text-[11px] font-mono text-[#A1A1AA]">
                  {analysis.summary.positive_percentage}% of batch
                </div>
              </div>

              <div className="rounded-2xl border border-[#E50935]/40 bg-[#121212] p-5">
                <div className="font-mono text-[11px] uppercase tracking-wider text-[#FF4D6D]">Negative</div>
                <div data-testid="batch-negative-count" className="mt-2 font-display text-3xl font-bold text-[#FF4D6D]">
                  {analysis.summary.negative_count.toLocaleString()}
                </div>
                <div className="mt-1 text-[11px] font-mono text-[#A1A1AA]">
                  {analysis.summary.negative_percentage}% of batch
                </div>
              </div>

              <div className="rounded-2xl border border-[#292929] bg-[#121212] p-5">
                <div className="font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">Column Used</div>
                <div className="mt-2 font-mono text-sm font-bold text-[#F5F5F5] truncate">
                  {analysis.selected_column}
                </div>
                <div className="mt-1 text-[11px] font-mono text-[#A1A1AA]">
                  {analysis.skipped_empty_rows} blank skipped
                </div>
              </div>
            </div>

            {/* Batch Sentiment Pie Chart */}
            <div className="lg:col-span-4 rounded-2xl border border-[#292929] bg-[#121212] p-5 flex items-center justify-between">
              <div className="h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={38}
                      outerRadius={58}
                      paddingAngle={4}
                    >
                      {pieData.map((entry) => (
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
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Filter & Export Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#292929] bg-[#121212] p-4">
            <div className="flex flex-wrap items-center gap-2">
              {['ALL', 'POSITIVE', 'NEGATIVE'].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setFilterSentiment(opt)}
                  className={`rounded-lg px-3 py-1.5 font-mono text-xs transition cursor-pointer ${
                    filterSentiment === opt
                      ? 'bg-[#E50935] text-white'
                      : 'border border-[#292929] bg-[#080808] text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  {opt}
                </button>
              ))}
              <div className="relative ml-0 sm:ml-2">
                <Search className="w-3.5 h-3.5 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter reviews..."
                  className="rounded-lg border border-[#292929] bg-[#080808] pl-8 pr-3 py-1.5 text-xs text-[#F5F5F5] placeholder-[#A1A1AA]/50 focus:border-[#E50935] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              data-testid="download-csv-btn"
              onClick={handleDownloadResultsCsv}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E50935]/50 bg-[#E50935]/15 px-4 py-2 text-xs font-semibold text-[#FF4D6D] hover:bg-[#E50935] hover:text-white transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download Results CSV
            </button>
          </div>

          {/* Results Table */}
          <div className="overflow-x-auto rounded-2xl border border-[#292929] bg-[#121212]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#292929] bg-[#0c0c0e] font-mono text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                  <th className="py-3.5 px-4">#</th>
                  <th className="py-3.5 px-4">Original Review</th>
                  <th className="py-3.5 px-4">Predicted Sentiment</th>
                  <th className="py-3.5 px-4 text-right">Positive Prob</th>
                  <th className="py-3.5 px-4 text-right">Negative Prob</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#292929]/70 text-xs">
                {filteredRows.map((row) => {
                  const isPos = row.sentiment === 'POSITIVE';
                  return (
                    <tr key={row.index} className="hover:bg-[#18181b]/70 transition">
                      <td className="py-3.5 px-4 font-mono text-[#A1A1AA]">{row.index + 1}</td>
                      <td className="py-3.5 px-4 text-[#F5F5F5] max-w-xl">{row.review_text}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                            isPos
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : 'bg-[#E50935]/15 text-[#FF4D6D] border border-[#E50935]/40'
                          }`}
                        >
                          {isPos ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                          {row.sentiment}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-emerald-400">
                        {(row.positive_probability * 100).toFixed(2)}%
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-[#FF4D6D]">
                        {(row.negative_probability * 100).toFixed(2)}%
                      </td>
                    </tr>
                  );
                })}
                {filteredRows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-[#A1A1AA]">
                      No matching predictions for the active filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
