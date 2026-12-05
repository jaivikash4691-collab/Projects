import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '@/App';
import * as api from '@/services/api';

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }) => <div data-testid="recharts-mock">{children}</div>,
  PieChart: ({ children }) => <div>{children}</div>,
  Pie: () => null,
  Cell: () => null,
  BarChart: ({ children }) => <div>{children}</div>,
  Bar: () => null,
  CartesianGrid: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
  Legend: () => null,
}));

const MOCK_METRICS = {
  model_name: 'VANTA SENSE Sentiment Classifier',
  deployed_model_name: 'Logistic Regression (TF-IDF)',
  model_version: '1.0.0',
  environment: { python_version: '3.14.6', scikit_learn_version: '1.9.1' },
  dataset: {
    dataset_name: 'Amazon Review Polarity (fancyzhx/amazon_polarity)',
    license: 'Apache License 2.0',
    sampling_method: 'Balanced 40K streaming sample',
  },
  preprocessing: {
    initial_rows: 40000,
    duplicate_reviews_removed: 1,
    class_balance_trim_removed: 1,
    final_cleaned_rows: 39998,
    final_class_distribution: { NEGATIVE: 19999, POSITIVE: 19999, negative_pct: 50.0, positive_pct: 50.0 },
    quality_metrics: {
      avg_word_count: 78.21,
      reviews_with_preserved_negations: 24869,
      preserved_negation_examples: ['not', 'never', 'no'],
    },
  },
  split: {
    train_size: 31998,
    test_size: 8000,
    random_state: 42,
    train: { NEGATIVE: 15999, POSITIVE: 15999 },
    test: { NEGATIVE: 4000, POSITIVE: 4000 },
  },
  feature_extraction: {
    max_features: 10000,
    actual_vocabulary_size: 10000,
    ngram_range: [1, 2],
    min_df: 3,
    max_df: 0.9,
  },
  evaluation: {
    accuracy: 0.9079,
    precision: 0.9079,
    recall: 0.9079,
    f1_score: 0.9079,
    roc_auc: 0.9676,
    confusion_matrix: { matrix: [[3645, 355], [382, 3618]], tn: 3645, fp: 355, fn: 382, tp: 3618 },
    classification_report: {
      NEGATIVE: { precision: 0.905, recall: 0.911, 'f1-score': 0.908, support: 4000 },
      POSITIVE: { precision: 0.911, recall: 0.905, 'f1-score': 0.908, support: 4000 },
    },
  },
  model_comparison: [
    {
      model_key: 'logistic_regression',
      display_name: 'Logistic Regression (TF-IDF)',
      accuracy: 0.9079,
      precision: 0.9079,
      recall: 0.9079,
      f1_score: 0.9079,
      roc_auc: 0.9676,
      is_deployed: true,
    },
  ],
  top_features: {
    positive: [{ term: 'great', weight: 10.95 }],
    negative: [{ term: 'not', weight: -9.87 }],
  },
  artifacts: { model_size_mb: 0.183, plots: ['confusion_matrix.png'] },
};

describe('VANTA SENSE Frontend Application', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(api, 'checkHealth').mockResolvedValue({
      status: 'healthy',
      model_loaded: true,
      database_connected: true,
    });
    vi.spyOn(api, 'fetchModelMetrics').mockResolvedValue(MOCK_METRICS);
    vi.spyOn(api, 'fetchModelInfo').mockResolvedValue({
      summary: { model_name: 'VANTA SENSE Sentiment Classifier', algorithm: 'Logistic Regression', vocabulary_size: 10000 },
      artifacts: MOCK_METRICS.artifacts,
    });
    vi.spyOn(api, 'predictBatch').mockResolvedValue({
      results: [
        { index: 0, review_text: 'Great headphones', sentiment: 'POSITIVE', predicted_class: 1, positive_probability: 0.95, negative_probability: 0.05 },
      ],
      summary: { total_reviews: 1, positive_count: 1, negative_count: 0, positive_percentage: 100, negative_percentage: 0, processing_time_ms: 1.2 },
    });
    vi.spyOn(api, 'fetchHistory').mockResolvedValue({
      items: [
        {
          id: 1,
          review_text: 'Amazing headphones and crisp sound!',
          sentiment: 'POSITIVE',
          predicted_class: 1,
          positive_probability: 0.951,
          negative_probability: 0.049,
          source: 'single',
          processing_time_ms: 1.4,
          created_at: '2026-12-05T07:30:00Z',
        },
      ],
      total_matching: 1,
      stats: {
        total_analyzed: 1,
        positive_count: 1,
        negative_count: 0,
        positive_percentage: 100,
        negative_percentage: 0,
        avg_positive_probability: 0.951,
        daily_trend: [{ date: '2026-12-05', positive: 1, negative: 0, total: 1 }],
      },
    });
  });

  it('renders landing page hero, workflow, and real model metrics', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent(/EVERY REVIEW/i);
    expect(h1).toHaveTextContent(/TELLS A STORY\./i);
    await waitFor(() => {
      expect(screen.getAllByText(/90\.79%/i).length).toBeGreaterThan(0);
    });
  });

  it('validates empty review and displays prediction on Sentiment Analyzer', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'predictReview').mockResolvedValue({
      review_text: 'Fantastic build quality!',
      cleaned_text: 'fantastic build quality!',
      sentiment: 'POSITIVE',
      predicted_class: 1,
      positive_probability: 0.9624,
      negative_probability: 0.0376,
      processing_time_ms: 2.1,
      model_info: { algorithm: 'Logistic Regression (TF-IDF)', vocabulary_size: 10000 },
      token_contributions: [
        { token: 'fantastic', tfidf_weight: 0.72, model_coefficient: 3.62, contribution: 2.61, direction: 'POSITIVE' },
      ],
    });

    render(
      <MemoryRouter initialEntries={['/analyze']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const submitBtn = screen.getByTestId('analyze-submit-btn');
    await user.click(submitBtn);
    expect(screen.getByText(/Please enter a product review before clicking Analyze/i)).toBeInTheDocument();

    const textarea = screen.getByLabelText(/Product Review Input/i);
    await user.type(textarea, 'Fantastic build quality!');
    expect(screen.getByTestId('char-counter')).toHaveTextContent('24 / 15,000 chars');

    await user.click(submitBtn);
    await waitFor(() => {
      expect(screen.getByTestId('prediction-sentiment-label')).toHaveTextContent('POSITIVE');
      expect(screen.getByTestId('positive-probability-value')).toHaveTextContent('96.24%');
    });
  });

  it('renders Batch Analyzer and validates invalid non-CSV upload', async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(
      <MemoryRouter initialEntries={['/batch']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Batch CSV Analyzer/i })).toBeInTheDocument();
    const input = screen.getByTestId('csv-file-input');
    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    await user.upload(input, badFile);
    expect(screen.getByText(/Please upload a valid \.csv file/i)).toBeInTheDocument();
    expect(screen.getByText(/Input Validation Notice/i)).toBeInTheDocument();
  });

  it('renders Analytics Dashboard separating user telemetry, dataset stats, and model metrics', async () => {
    render(
      <MemoryRouter initialEntries={['/analytics']}>
        <AppRoutes />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/1\. Application User Predictions/i)).toBeInTheDocument();
      expect(screen.getByText(/2\. Training Dataset Statistics/i)).toBeInTheDocument();
      expect(screen.getByText(/3\. Held-Out Model Evaluation Metrics/i)).toBeInTheDocument();
    });
  });

  it('renders Model Information page with real confusion matrix and metrics', async () => {
    render(
      <MemoryRouter initialEntries={['/model-info']}>
        <AppRoutes />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('cm-tn')).toHaveTextContent('3,645');
      expect(screen.getByTestId('cm-tp')).toHaveTextContent('3,618');
      expect(screen.getByTestId('metric-accuracy')).toHaveTextContent('90.79%');
    });
  });

  it('renders History page and clears prediction history', async () => {
    const user = userEvent.setup();
    const clearMock = vi.spyOn(api, 'clearHistory').mockResolvedValue({ cleared: true, deleted_count: 1 });

    render(
      <MemoryRouter initialEntries={['/history']}>
        <AppRoutes />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Amazing headphones and crisp sound!/i)).toBeInTheDocument();
    });

    await user.click(screen.getByTestId('clear-history-btn'));
    await waitFor(() => {
      expect(clearMock).toHaveBeenCalledTimes(1);
    });
  });

  it('configures 120000ms Axios timeout and normalizes VITE_API_BASE_URL for production', () => {
    expect(api.apiClient.defaults.timeout).toBe(120000);
    expect(api.resolveApiBaseUrl('https://vanta-sense-api.onrender.com', false)).toBe(
      'https://vanta-sense-api.onrender.com/api'
    );
    expect(api.resolveApiBaseUrl('https://vanta-sense-api.onrender.com/api/', false)).toBe(
      'https://vanta-sense-api.onrender.com/api'
    );
    expect(api.resolveApiBaseUrl('', true)).toBe('/api');
  });
});
