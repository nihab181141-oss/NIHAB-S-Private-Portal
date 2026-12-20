/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "Something unexpected happened.",
    };
  }

  componentDidCatch(error: Error) {
    console.error("Application ErrorBoundary caught:", error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = "A sync or display error occurred. Please reload to continue.";
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) friendly = parsed.error;
      } catch {
        if (this.state.message) friendly = this.state.message;
      }

      return (
        <div className="min-h-screen w-full flex items-center justify-center p-6 text-ink">
          <div className="os-card-white max-w-md w-full p-6 sm:p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-negative-bg text-negative flex items-center justify-center mx-auto">
              <AlertTriangle size={22} />
            </div>
            <h1 className="text-[22px] font-bold text-ink">Something went wrong</h1>
            <p className="text-sm text-ink-secondary leading-relaxed break-words">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="os-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold cursor-pointer"
            >
              <RotateCcw size={15} />
              <span>Reload Portal</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
