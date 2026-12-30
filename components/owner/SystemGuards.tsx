"use client";

// حارس الواجهة: ErrorBoundary + تركيب رادار الأخطاء (Module 9/10).
// يُستخدم داخل app/layout.tsx ليغطي كل الصفحات دون التأثير على التصميم.

import React from "react";
import {
  formatIssueReport,
  installErrorTelemetry,
  recordUiError,
} from "@/lib/owner/architecture";

interface BoundaryState {
  hasError: boolean;
  message: string;
}

class UiErrorBoundary extends React.Component<
  { children: React.ReactNode },
  BoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : String(error),
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    recordUiError({
      message: error instanceof Error ? error.message : String(error),
      source: (info.componentStack || "").split("\n")[1]?.trim().slice(0, 180) || "ErrorBoundary",
      kind: "boundary",
    });
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div
        dir="rtl"
        className="mx-auto my-10 max-w-xl rounded-2xl border border-rose-500/40 bg-[#12141a] p-6 text-zinc-100"
      >
        <h2 className="text-lg font-extrabold text-rose-300">حدث خطأ غير متوقع في هذه الصفحة</h2>
        <p className="mt-2 text-xs text-zinc-400">
          تم تسجيل الخطأ في رادار الأخطاء داخل لوحة المالك. يمكنك نسخ تقرير المشكلة لإرساله للدعم.
        </p>
        <pre className="mt-3 max-h-40 overflow-auto rounded-xl border border-white/10 bg-black/40 p-3 text-[11px] text-zinc-300">
          {this.state.message}
        </pre>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              try {
                void navigator.clipboard?.writeText(formatIssueReport(this.state.message));
              } catch {
                // تجاهل
              }
            }}
            className="rounded-full border border-white/15 px-4 py-2 text-xs font-bold text-white"
          >
            نسخ تقرير المشكلة
          </button>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: "" });
              if (typeof window !== "undefined") window.location.reload();
            }}
            className="rounded-full bg-white px-4 py-2 text-xs font-black text-zinc-950"
          >
            إعادة تحميل الصفحة
          </button>
        </div>
      </div>
    );
  }
}

export function TelemetryHost() {
  React.useEffect(() => {
    const uninstall = installErrorTelemetry();
    return uninstall;
  }, []);
  return null;
}

export default function SystemGuards({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TelemetryHost />
      <UiErrorBoundary>{children}</UiErrorBoundary>
    </>
  );
}
