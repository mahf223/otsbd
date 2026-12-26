import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { BrandLogo, PrimaryButton, SecondaryButton } from './Primitives';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected UI error',
    };
  }

  componentDidCatch(error: Error): void {
    // Log error message locally without exposing sensitive user credentials or DB contents
    console.error('[OTS UI Recovery]', error?.name, error?.message);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  handleTryRecover = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <BrandLogo size={38} />
            <div>
              <h1 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                OTS Business Desk
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                অর্গানিক ট্রাফিক সলিউশন বিডি
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0 text-sm">
              <p className="font-semibold">
                অ্যাপ্লিকেশনে একটি অপ্রত্যাশিত ত্রুটি ঘটেছে / Unexpected error occurred
              </p>
              <p className="mt-1 text-xs leading-relaxed opacity-90">
                আপনার ব্যবসায়িক ডাটাবেস সম্পূর্ণ নিরাপদ আছে এবং কোনো তথ্য মুছে ফেলা হয়নি। অনুগ্রহ করে
                পুনরায় চেষ্টা করুন অথবা অ্যাপটি রিলোড করুন।
              </p>
              <p className="mt-1 text-xs leading-relaxed opacity-80">
                Your local SQLite database is untouched and safe. No business data has been deleted.
              </p>
            </div>
          </div>

          {this.state.errorMessage && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
              {this.state.errorMessage}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
            <SecondaryButton type="button" onClick={this.handleTryRecover}>
              পুনরায় চালু করুন / Retry View
            </SecondaryButton>
            <PrimaryButton type="button" onClick={this.handleReload}>
              <RotateCcw className="h-4 w-4" />
              <span>রিলোড করুন / Reload App</span>
            </PrimaryButton>
          </div>
        </div>
      </div>
    );
  }
}
