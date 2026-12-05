import { useLocation } from 'react-router-dom';
import { MotionConfig, motion } from 'motion/react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';

export function MainLayout({ children }) {
  const location = useLocation();

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen flex flex-col bg-[#080808] text-[#F5F5F5]">
        {/* Subtle dark grid & film grain layer */}
        <div className="pointer-events-none fixed inset-0 vanta-grid-bg opacity-45 z-0" aria-hidden="true" />
        <div className="pointer-events-none fixed inset-0 vanta-noise-overlay z-0" aria-hidden="true" />

        <div className="relative z-10 flex min-h-screen flex-col">
          <Navbar />
          <main className="flex-1">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </main>
          <Footer />
        </div>
      </div>
    </MotionConfig>
  );
}
