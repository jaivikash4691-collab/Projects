import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Activity, ArrowUpRight, Menu, X } from 'lucide-react';
import { AnimatedBackground } from '@/animations/motion-primitives/AnimatedBackground';
import { checkHealth } from '@/services/api';

const NAV_ITEMS = [
  { id: '/', label: 'Home', to: '/' },
  { id: '/analyze', label: 'Analyze', to: '/analyze' },
  { id: '/batch', label: 'Batch CSV', to: '/batch' },
  { id: '/analytics', label: 'Analytics', to: '/analytics' },
  { id: '/how-it-works', label: 'How It Works', to: '/#how-it-works' },
  { id: '/model-info', label: 'Model Information', to: '/model-info' },
  { id: '/history', label: 'History', to: '/history' },
];

export function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [apiOnline, setApiOnline] = useState(null);

  useEffect(() => {
    let active = true;
    const ping = async () => {
      try {
        const res = await checkHealth();
        if (active) setApiOnline(Boolean(res?.model_loaded));
      } catch {
        if (active) setApiOnline(false);
      }
    };
    ping();
    const timer = window.setInterval(ping, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const activeNavId =
    location.pathname === '/' && location.hash === '#how-it-works'
      ? '/how-it-works'
      : location.pathname;

  const handleNavClick = (item) => {
    setMobileOpen(false);
    if (item.to === '/#how-it-works') {
      if (location.pathname !== '/') {
        navigate('/');
        window.setTimeout(() => {
          document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
        }, 200);
      } else {
        document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
    navigate(item.to);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[#292929]/80 bg-[#080808]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link to="/" onClick={() => setMobileOpen(false)} className="group flex items-center gap-3 focus:outline-none">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#E50935]/50 bg-[#121212] shadow-[0_0_20px_-4px_rgba(229,9,53,0.55)]">
            <span className="font-mono text-sm font-bold tracking-tighter text-[#FF4D6D]">VS</span>
            <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#E50935] ring-2 ring-[#080808]" />
          </div>
          <div>
            <div className="font-display text-base font-bold tracking-wider text-[#F5F5F5] group-hover:text-white transition">
              VANTA <span className="text-[#E50935]">SENSE</span>
            </div>
            <div className="hidden sm:block text-[10px] font-mono uppercase tracking-[0.2em] text-[#A1A1AA]">
              NLP Sentiment Engine
            </div>
          </div>
        </Link>

        {/* Desktop Nav with Motion Primitives AnimatedBackground */}
        <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-1 rounded-full border border-[#292929] bg-[#121212]/90 p-1">
          <AnimatedBackground
            defaultValue={activeNavId}
            className="rounded-full bg-[#E50935]/20 border border-[#E50935]/50"
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeNavId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-id={item.id}
                  onClick={() => handleNavClick(item)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors cursor-pointer ${
                    isActive ? 'text-white' : 'text-[#A1A1AA] hover:text-[#F5F5F5]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </AnimatedBackground>
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-3">
          <div
            className="hidden sm:inline-flex items-center gap-2 rounded-full border border-[#292929] bg-[#121212] px-3 py-1.5 text-[11px] font-mono"
            title={apiOnline ? 'FastAPI ML pipeline online' : 'FastAPI ML backend offline'}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                apiOnline === null
                  ? 'bg-zinc-500 animate-pulse'
                  : apiOnline
                  ? 'bg-emerald-400 shadow-[0_0_8px_#22c55e]'
                  : 'bg-[#E50935] shadow-[0_0_8px_#E50935]'
              }`}
            />
            <span className="text-[#A1A1AA]">
              {apiOnline === null ? 'CHECKING' : apiOnline ? 'ML ONLINE' : 'API OFFLINE'}
            </span>
          </div>

          <Link
            to="/analyze"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#E50935] px-4 py-2 text-xs font-semibold text-white shadow-[0_0_24px_-6px_rgba(229,9,53,0.75)] hover:bg-[#ff1947] transition"
          >
            Get Started
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex lg:hidden items-center justify-center rounded-lg border border-[#292929] bg-[#121212] p-2 text-[#F5F5F5] hover:border-[#E50935]/60 transition cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden border-t border-[#292929] bg-[#0c0c0d] lg:hidden"
          >
            <div className="space-y-1 px-4 py-4">
              {NAV_ITEMS.map((item) => {
                const isActive = activeNavId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item)}
                    className={`w-full text-left rounded-lg px-3.5 py-2.5 text-sm font-medium transition cursor-pointer ${
                      isActive
                        ? 'bg-[#E50935]/15 text-white border border-[#E50935]/40'
                        : 'text-[#A1A1AA] hover:bg-[#121212] hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
              <div className="pt-2 flex items-center justify-between border-t border-[#292929]">
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#A1A1AA]">
                  <Activity className="w-3.5 h-3.5 text-[#E50935]" />
                  {apiOnline ? 'FastAPI ML Ready' : 'API Disconnected'}
                </span>
                <Link
                  to="/analyze"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#E50935] px-3.5 py-2 text-xs font-semibold text-white"
                >
                  Get Started
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
