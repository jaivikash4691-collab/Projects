import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected UI error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#080808] text-[#F5F5F5] flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-2xl border border-[#E50935]/40 bg-[#121212] p-8 space-y-4">
            <div className="flex items-center gap-3 text-[#FF4D6D]">
              <AlertTriangle className="w-6 h-6" />
              <h2 className="text-xl font-bold">Interface Recovery</h2>
            </div>
            <p className="text-sm text-[#A1A1AA]">{this.state.errorMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#E50935] px-4 py-2 text-sm font-semibold text-white hover:bg-[#c8072e] transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
