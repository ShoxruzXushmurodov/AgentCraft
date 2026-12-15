import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Kutilmagan xatolik yuz berdi.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F9F9] dark:bg-[#090F13] flex items-center justify-center p-4 sm:p-6">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8">
            <div className="flex items-center gap-3 text-red-700 dark:text-red-400 mb-4">
              <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                Xatolik yuz berdi
              </h1>
            </div>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
              Sahifani yuklashda texnik nosozlik kuzatildi. Iltimos, sahifani qayta yuklang.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Sahifani yangilash</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
