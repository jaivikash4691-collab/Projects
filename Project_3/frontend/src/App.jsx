import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { MainLayout } from '@/layouts/MainLayout';
import { LandingPage } from '@/pages/LandingPage';
import { AnalyzerPage } from '@/pages/AnalyzerPage';
import { BatchAnalyzerPage } from '@/pages/BatchAnalyzerPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { ModelInfoPage } from '@/pages/ModelInfoPage';
import { HistoryPage } from '@/pages/HistoryPage';

export function AppRoutes() {
  return (
    <MainLayout>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/analyze" element={<AnalyzerPage />} />
        <Route path="/batch" element={<BatchAnalyzerPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/model-info" element={<ModelInfoPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </MainLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </ErrorBoundary>
  );
}
