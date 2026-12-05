import { Link } from 'react-router-dom';
import { Database, ExternalLink, Github, Terminal } from 'lucide-react';

const GITHUB_URL = import.meta.env.VITE_GITHUB_REPO_URL || 'https://github.com/your-username/vanta-sense';

export function Footer() {
  return (
    <footer className="border-t border-[#292929] bg-[#080808] pt-14 pb-10 text-sm text-[#A1A1AA]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand & Project Details */}
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E50935]/50 bg-[#121212]">
                <span className="font-mono text-sm font-bold text-[#FF4D6D]">VS</span>
              </div>
              <div>
                <div className="font-display text-lg font-bold tracking-wider text-[#F5F5F5]">
                  VANTA <span className="text-[#E50935]">SENSE</span>
                </div>
                <p className="text-xs text-[#A1A1AA]">Understand Every Review. Discover Every Sentiment.</p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[#A1A1AA] max-w-md">
              Production-grade supervised NLP platform for binary sentiment classification of Amazon product
              reviews. Powered by a Scikit-learn TF-IDF + Logistic Regression pipeline served via FastAPI.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-[#292929] bg-[#121212] px-3 py-1.5 text-xs font-medium text-[#F5F5F5] hover:border-[#E50935]/60 transition"
              >
                <Github className="w-3.5 h-3.5 text-[#FF4D6D]" />
                GitHub Repository
                <ExternalLink className="w-3 h-3 text-[#A1A1AA]" />
              </a>
            </div>
          </div>

          {/* Navigation */}
          <div className="md:col-span-3 space-y-3">
            <h4 className="font-mono text-xs font-semibold uppercase tracking-widest text-[#F5F5F5]">
              Platform
            </h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/" className="hover:text-white transition">Home</Link></li>
              <li><Link to="/analyze" className="hover:text-white transition">Sentiment Analyzer</Link></li>
              <li><Link to="/batch" className="hover:text-white transition">Batch CSV Analyzer</Link></li>
              <li><Link to="/analytics" className="hover:text-white transition">Analytics Dashboard</Link></li>
              <li><Link to="/model-info" className="hover:text-white transition">Model Information</Link></li>
              <li><Link to="/history" className="hover:text-white transition">Prediction History</Link></li>
            </ul>
          </div>

          {/* Technology & Dataset Attribution */}
          <div className="md:col-span-4 space-y-3">
            <h4 className="font-mono text-xs font-semibold uppercase tracking-widest text-[#F5F5F5]">
              Stack & Dataset Attribution
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {['Python', 'Scikit-learn', 'TF-IDF', 'Logistic Regression', 'FastAPI', 'Pandas', 'React', 'Recharts'].map((tech) => (
                <span
                  key={tech}
                  className="rounded-md border border-[#292929] bg-[#121212] px-2 py-0.5 text-[11px] font-mono text-[#A1A1AA]"
                >
                  {tech}
                </span>
              ))}
            </div>
            <div className="rounded-xl border border-[#292929] bg-[#121212]/70 p-3 text-[11px] leading-relaxed space-y-1">
              <div className="flex items-center gap-1.5 font-medium text-[#F5F5F5]">
                <Database className="w-3.5 h-3.5 text-[#E50935]" />
                Dataset: fancyzhx/amazon_polarity (Apache-2.0)
              </div>
              <p className="text-[#A1A1AA]">
                Derived from Amazon Reviews (McAuley & Leskovec, RecSys 2013) and Polarity Benchmark
                (Zhang, Zhao & LeCun, NIPS 2015). Labels: 1–2 stars = NEGATIVE (0), 4–5 stars = POSITIVE (1);
                3-star neutral reviews excluded.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#292929]/80 pt-6 text-xs text-[#A1A1AA]">
          <div className="flex items-center gap-2 font-mono">
            <Terminal className="w-3.5 h-3.5 text-[#E50935]" />
            <span>VANTA SENSE — Supervised ML Sentiment Classification</span>
          </div>
          <span>Real Scikit-learn inference. No simulated predictions.</span>
        </div>
      </div>
    </footer>
  );
}
