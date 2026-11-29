import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 m-4 bg-red-50 dark:bg-red-900/20 border border-red-200 rounded-2xl text-center">
          <p className="text-xl font-bold text-red-800 dark:text-red-300">कुछ गड़बड़ हो गई / Something went wrong</p>
          <button
            onClick={() => this.setState({ hasError: false })}
            className="mt-4 px-5 py-2.5 bg-red-600 text-white rounded-xl font-semibold hover:bg-red-700"
          >
            दोबारा कोशिश करें / Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
