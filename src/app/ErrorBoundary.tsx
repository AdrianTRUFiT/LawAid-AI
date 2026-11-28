import React from 'react';

interface State {
  error: Error | null;
}

export default class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('LawAidAI error', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="mx-auto max-w-lg rounded-2xl border border-line bg-white p-6 text-center">
        <h1 className="font-serif text-2xl font-semibold">Something went wrong on this page</h1>
        <p className="mt-2 text-muted">Your information is still saved on this device. Try going back to the home page.</p>
        <div className="mt-5 flex justify-center gap-2">
          <button
            className="rounded-lg bg-ink px-4 py-2.5 text-sm font-medium text-white"
            onClick={() => {
              window.location.hash = '#/home';
              this.setState({ error: null });
            }}
          >
            Go to home
          </button>
          <button className="rounded-lg border border-line px-4 py-2.5 text-sm font-medium" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      </div>
    );
  }
}
