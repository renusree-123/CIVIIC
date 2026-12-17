interface ErrorMessageProps {
  message?: string | null;
  title?: string;
}

export function ErrorMessage({
  message,
  title = 'Something went wrong',
}: ErrorMessageProps) {
  if (!message) {
    return null;
  }

  return (
    <div
      role="alert"
      className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
    >
      <p className="font-semibold">{title}</p>
      <p className="mt-0.5 text-rose-700">{message}</p>
    </div>
  );
}
