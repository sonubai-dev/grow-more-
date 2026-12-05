import React from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { isChunkLoadError } from '../../lib/lazyWithRetry';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isChunkError: boolean;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  public declare readonly props: AppErrorBoundaryProps;

  public state: AppErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    isChunkError: false,
  };

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    const chunkErr = isChunkLoadError(error);
    const rawMsg = error instanceof Error ? error.message : String(error || '');
    return {
      hasError: true,
      errorMessage: chunkErr
        ? 'A new update of ZellonAI was just deployed. Please refresh once to load the latest version.'
        : rawMsg || 'Something unexpected happened while rendering this page.',
      isChunkError: chunkErr,
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('[AppErrorBoundary] Uncaught UI error:', error, info.componentStack);
  }

  handleReload = (): void => {
    try {
      sessionStorage.removeItem('zellonai_chunk_retry_v1');
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        id="app-error-boundary"
        className="min-h-screen bg-slate-50 flex items-center justify-center p-4"
      >
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-7 text-center shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            {this.state.isChunkError ? 'App Update Available' : 'Something went wrong'}
          </h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            {this.state.isChunkError
              ? 'We released a fresh update to ZellonAI. Refresh your browser to continue smoothly.'
              : 'An unexpected display issue occurred. Refreshing the page usually resolves it right away.'}
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-2.5 justify-center">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh Page
            </button>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
              Go Home
            </button>
          </div>
        </div>
      </div>
    );
  }
}
