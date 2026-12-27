import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
  };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Zenia UI ErrorBoundary caught error:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] w-full bg-[#06080F] text-slate-100 flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-3xl bg-[#0E1324] border border-white/10 p-6 text-center shadow-2xl">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center">
              <AlertTriangle className="w-7 h-7 text-amber-400" />
            </div>
            <h1 className="text-lg font-extrabold text-white mb-2">
              Samahani, hitilafu imetokea
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed mb-6">
              Kuna tatizo la muda limejitokeza wakati wa kupakia ukurasa huu. Data zako zipo salama. Tafadhali pakia upya programu.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full min-h-[48px] px-5 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Pakia Upya</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
