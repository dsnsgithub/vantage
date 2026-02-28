export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-16">
      <div className="glass relative w-full max-w-2xl overflow-hidden rounded-[2rem] px-8 py-10 text-center shadow-[0_30px_90px_rgba(120,96,63,0.14)] sm:px-12 sm:py-14">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[rgba(119,100,71,0.35)] to-transparent" />

        <div className="mb-8 flex items-center justify-center gap-4">
          <span className="rounded-full border border-[rgba(119,100,71,0.18)] bg-white/40 px-4 py-1.5 text-[10px] font-medium uppercase tracking-[0.38em] text-[var(--text-muted)]">
            IrvineHacks 2026
          </span>
          <span className="h-px w-12 bg-[rgba(119,100,71,0.2)]" />
          <span className="text-[10px] font-medium uppercase tracking-[0.32em] text-[var(--text-muted)]">
            Field Guide
          </span>
        </div>

        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.34em] text-[var(--accent)]">
          Map-first home search
        </p>
        <h1 className="mb-4 text-5xl font-semibold tracking-[-0.04em] text-[var(--text-primary)] sm:text-6xl">
          Vantage
        </h1>
        <p className="text-base text-[var(--text-secondary)] sm:text-xl">
          AI-powered real estate assistant
        </p>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[var(--text-muted)] sm:text-base">
          A calmer way to compare homes, neighborhoods, and real-world context
          with a warm, traditional-map feel.
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3 text-xs text-[var(--text-secondary)]">
          <span className="rounded-full border border-[rgba(119,100,71,0.16)] bg-white/35 px-3 py-1.5">
            Neighborhood context
          </span>
          <span className="rounded-full border border-[rgba(119,100,71,0.16)] bg-white/35 px-3 py-1.5">
            Safety and climate
          </span>
          <span className="rounded-full border border-[rgba(119,100,71,0.16)] bg-white/35 px-3 py-1.5">
            Human-friendly ranking
          </span>
        </div>
      </div>
    </main>
  );
}
