export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="glass w-full max-w-xl px-10 py-14 text-center shadow-[0_24px_120px_rgba(120,96,63,0.14)]">
        <p className="mb-4 text-xs uppercase tracking-[0.45em] text-[var(--text-muted)]">
          IrvineHacks 2026
        </p>
        <h1 className="mb-3 text-4xl font-semibold tracking-tight sm:text-5xl">
          Vantage
        </h1>
        <p className="text-base text-[var(--text-secondary)] sm:text-lg">
          AI-powered real estate assistant
        </p>
      </div>
    </main>
  );
}
