import type { Metadata } from "next";
import { snapshot, type Stats } from "@/lib/stats";
import { TRACKS, IDENTS, TOTAL_SECONDS } from "@/lib/schedule";

/**
 * The dashboard.
 *
 * Open: no key, no cookie, no login. It is unlinked from the site and excluded
 * from robots.txt and the sitemap, but anyone who types the path can read it,
 * so treat everything shown here as public. That is fine for what it holds,
 * which is counts and durations and nothing about any individual. Do not add a
 * figure here that you would not publish.
 */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Analytics",
  // Belt and braces: gated anyway, but no reason to invite a crawler.
  robots: { index: false, follow: false, nocache: true },
};

function duration(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return "-";
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

export default async function AnalyticsPage() {
  const stats = snapshot();

  return (
    <main className="mx-auto max-w-5xl px-5 pb-24 pt-16 sm:px-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Analytics</h1>
        <p className="mt-3 max-w-[62ch] text-sm leading-relaxed text-ink-dim">
          Derived from the presence heartbeat the player already sends. Nothing identifying is
          stored: no IP, no user agent, no referrer. Counters live in memory, so they reset on
          deploy and each server instance only sees its own traffic. This page is unlisted but
          not protected, so treat these numbers as public.
        </p>
      </header>

      <Section title="Right now">
        <Stat label="Listening" value={String(stats.liveNow)} />
        <Stat label="Longest current session" value={duration(stats.longestLiveMs)} />
        <Stat label="Peak concurrent" value={String(stats.peakConcurrent)} />
        <Stat label="Uptime" value={duration(stats.uptimeMs)} />
      </Section>

      <Section title="People">
        <Stat label="Unique visitors" value={String(stats.uniqueVisitors)} />
        <Stat label="New in last 24h" value={String(stats.newVisitorsToday)} />
        <Stat label="Sessions started" value={String(stats.sessionsStarted)} />
        <Stat
          label="Repeat sessions"
          value={
            stats.returningShare === null ? "-" : `${Math.round(stats.returningShare * 100)}%`
          }
        />
      </Section>

      <Section title="How long they stay">
        <Stat label="Average session" value={duration(stats.averageSessionMs)} />
        <Stat label="Median session" value={duration(stats.medianSessionMs)} />
        <Stat label="Longest session" value={duration(stats.longestSessionMs)} />
        <Stat label="Total listening" value={duration(stats.totalListeningMs)} />
      </Section>

      <Section title="The channel">
        <Stat label="Songs" value={String(TRACKS.length)} />
        <Stat label="Rotation" value={`${(TOTAL_SECONDS / 3600).toFixed(1)}h`} />
        <Stat label="Break clips" value={String(IDENTS.length)} />
        <Stat label="Completed sessions measured" value={String(stats.completedSessions)} />
      </Section>

      <p className="mt-14 font-mono text-[11px] text-ink-dim/70">
        Instance booted {new Date(stats.bootedAt).toISOString()}
      </p>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-dim">{title}</h2>
      <dl className="mt-5 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">{children}</dl>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-dim">{label}</dt>
      <dd className="mt-1 font-mono text-2xl tabular-nums text-ink">{value}</dd>
    </div>
  );
}

export type { Stats };
