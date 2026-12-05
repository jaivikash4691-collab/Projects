import axios from 'axios';

export function resolveApiBaseUrl(rawEnvUrl = import.meta.env.VITE_API_BASE_URL, isDev = import.meta.env.DEV) {
  if (rawEnvUrl && String(rawEnvUrl).trim()) {
    const cleaned = String(rawEnvUrl).trim().replace(/\/+$/, '');
    return cleaned.endsWith('/api') ? cleaned : `${cleaned}/api`;
  }
  return isDev ? '/api' : 'http://127.0.0.1:8000/api';
}

const API_BASE_URL = resolveApiBaseUrl();

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 120000,
});

export function extractApiError(error, fallback = 'An unexpected error occurred communicating with the ML backend.') {
  if (error?.response?.data?.detail) {
    return typeof error.response.data.detail === 'string'
      ? error.response.data.detail
      : JSON.stringify(error.response.data.detail);
  }
  if (error?.code === 'ECONNABORTED') {
    return 'Request timed out waiting for the ML inference server (the backend may still be waking up on free hosting — please retry).';
  }
  if (error?.message === 'Network Error' || !error?.response) {
    return `Cannot reach the VANTA SENSE ML backend (${API_BASE_URL}). If deployed on a free hosting tier, the server may be waking from sleep — please wait a few seconds and retry.`;
  }
  if (error.response.status >= 500 && !error.response.data?.detail) {
    return `Cannot reach the VANTA SENSE FastAPI backend (HTTP ${error.response.status}). Make sure the Python Uvicorn server is running or awake.`;
  }
  return error?.message || fallback;
}

export async function checkHealth() {
  const { data } = await apiClient.get('/health');
  return data;
}

export async function predictReview(reviewText, saveHistory = true) {
  const { data } = await apiClient.post('/predict', {
    review_text: reviewText,
    save_history: saveHistory,
  });
  return data;
}

export async function predictBatch(reviews, source = 'batch_api', saveHistory = true) {
  const { data } = await apiClient.post('/predict/batch', {
    reviews,
    source,
    save_history: saveHistory,
  });
  return data;
}

export async function analyzeCsvUpload(file, columnName = '') {
  const formData = new FormData();
  formData.append('file', file);
  if (columnName) {
    formData.append('column_name', columnName);
  }
  const { data } = await apiClient.post('/analyze/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120000,
  });
  return data;
}

export async function fetchModelMetrics() {
  const { data } = await apiClient.get('/model/metrics');
  return data;
}

export async function fetchModelInfo() {
  const { data } = await apiClient.get('/model/info');
  return data;
}

export async function fetchHistory({ sentiment = 'ALL', search = '', limit = 200 } = {}) {
  const { data } = await apiClient.get('/history', {
    params: { sentiment, search, limit },
  });
  return data;
}

export async function clearHistory() {
  const { data } = await apiClient.post('/history/clear');
  return data;
}

export function getReportPlotUrl(plotName) {
  const base = API_BASE_URL.endsWith('/') ? API_BASE_URL.slice(0, -1) : API_BASE_URL;
  return `${base}/reports/${plotName}`;
}
