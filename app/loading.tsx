export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="flex min-h-[50dvh] items-center justify-center">
      <span className="size-10 animate-spin rounded-full border-2 border-gold/20 border-t-gold" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
