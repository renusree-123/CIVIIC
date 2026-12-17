interface LoadingIndicatorProps {
  label?: string;
  fullPage?: boolean;
}

export function LoadingIndicator({
  label = 'Loading...',
  fullPage = false,
}: LoadingIndicatorProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-center gap-3 text-slate-600 ${
        fullPage ? 'min-h-[50vh]' : 'py-6'
      }`}
    >
      <span
        aria-hidden="true"
        className="h-5 w-5 animate-spin rounded-full border-2 border-sky-700 border-t-transparent"
      />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}
