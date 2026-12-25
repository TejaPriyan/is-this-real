import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught application error:', error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12 text-ink">
          <div className="card max-w-md space-y-4 border-2 border-warn/40 p-6 text-center">
            <h1 className="font-display text-xl font-bold text-ink">Something went wrong</h1>
            <p className="text-sm text-muted leading-relaxed">
              The local C2PA verifier hit an unexpected error. Your files never left your browser.
            </p>
            {this.state.message && (
              <p className="rounded-lg border border-line bg-sunken p-2.5 font-mono text-xs text-muted break-words">
                {this.state.message}
              </p>
            )}
            <div className="flex items-center justify-center gap-3 pt-2">
              <button type="button" onClick={this.handleReset} className="btn btn-primary text-xs">
                Try again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="btn btn-ghost text-xs"
              >
                Reload page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
