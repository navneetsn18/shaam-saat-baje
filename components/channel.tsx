"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  SpeakerSimpleHigh,
  SpeakerSimpleSlash,
  SkipBack,
  SkipForward,
  ListBullets,
  Play,
  Pause,
  ArrowUpRight,
  Sun,
  SunDim,
  Moon,
  CloudSun,
} from "@phosphor-icons/react";
import { YoutubeAudio } from "@/components/youtube-audio";
import { Scene } from "@/components/scene";
import { Nostalgia } from "@/components/nostalgia";
import { SpinningFavicon } from "@/components/spinning-favicon";
import { usePresence } from "@/lib/use-presence";
import { SITE } from "@/lib/site";
import { phaseAt, type Phase } from "@/lib/daylight";
import { formatClock, itemAt, type Track } from "@/lib/schedule";
import { useShuffledOrder } from "@/lib/shuffle";
import { useSoundPreference, setSoundPreference } from "@/lib/sound-preference";

/** maxres is required at ingest time, so it exists; hq is belt and braces. */
const still = (track: Track) => `https://i.ytimg.com/vi/${track.id}/maxresdefault.jpg`;
const stillFallback = (track: Track) => `https://i.ytimg.com/vi/${track.id}/hqdefault.jpg`;

/**
 * Every visitor gets their own shuffled deck, dealt once per tab. Position is
 * held as "which card, and when did it start", so the running order advances by
 * itself and previous/next simply re-stamp the start time.
 */
type Position = { slot: number; startedAtMs: number };

export function Channel({ serverNow, initialPhase }: { serverNow: number; initialPhase: Phase }) {
  // First client render must match the server HTML, so it starts from the
  // server's instant. The viewer's own clock takes over on the first tick.
  const [now, setNow] = useState(serverNow);
  const [position, setPosition] = useState<Position>({ slot: 0, startedAtMs: serverNow });
  const soundPreference = useSoundPreference();
  /* null means "follow what this browser asked for last time". */
  const [mutedOverride, setMutedOverride] = useState<boolean | null>(null);
  const muted = mutedOverride ?? soundPreference === "off";

  /*
   * Holds the offset the song is frozen at; null means running. It starts at 0,
   * so the page arrives paused at the top of the first song. Nothing plays
   * until the listener presses play, which makes every start a real user
   * gesture and takes the browser's autoplay policy out of the equation.
   */
  const [pausedAt, setPausedAt] = useState<number | null>(0);
  /** False until the listener has started playback at least once. */
  const [everPlayed, setEverPlayed] = useState(false);
  const [breaks, setBreaks] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [audible, setAudible] = useState(false);
  const [failed, setFailed] = useState(false);
  const [overridePhase, setOverridePhase] = useState<Phase | null>(null);
  /*
   * The page is cached, so `initialPhase` is whatever the hour was when the
   * HTML was generated and can be stale by an hour or more. This follows the
   * real clock, and both the room and the chips read it, so they cannot
   * disagree about what time of day it is.
   */
  const [livePhase, setLivePhase] = useState<Phase>(initialPhase);

  useEffect(() => {
    const tick = () => setLivePhase(phaseAt());
    tick();
    const timer = window.setInterval(tick, 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const presence = usePresence();

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, []);

  const order = useShuffledOrder();

  // Rolling over to the next song is derived from elapsed time rather than
  // pushed by a timer, so a throttled tab catches up instead of falling behind.
  const { slot, offset } = useMemo(() => {
    if (pausedAt !== null) return { slot: position.slot, offset: pausedAt };
    let current = position.slot;
    let elapsed = (now - position.startedAtMs) / 1000;
    while (elapsed >= itemAt(current, order, breaks).track.seconds) {
      elapsed -= itemAt(current, order, breaks).track.seconds;
      current += 1;
    }
    return { slot: current, offset: Math.max(0, elapsed) };
  }, [position, now, order, pausedAt, breaks]);

  // What is coming, so the listener can see ahead and jump.
  const queue = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const at = slot + 1 + i;
        return { slot: at, ...itemAt(at, order, breaks) };
      }),
    [slot, order, breaks],
  );

  const jumpTo = useCallback((target: number) => {
    setPausedAt(null);
    setPosition({ slot: target, startedAtMs: Date.now() });
  }, []);

  const current = itemAt(slot, order, breaks);
  const track = current.track;
  const nextTrack = itemAt(slot + 1, order, breaks).track;
  const progress = Math.min(100, (offset / track.seconds) * 100);

  /*
   * Autoplay policy: a page may start playing on its own only while muted, and
   * only a real user gesture can lift that.
   */
  useEffect(() => {
    if (unlocked) return;
    const unmute = () => {
      setUnlocked(true);
      // Someone who muted the page last visit stays muted.
      if (soundPreference !== "off") setMutedOverride(false);
    };
    const options = { once: true, passive: true } as const;
    window.addEventListener("pointerdown", unmute, options);
    window.addEventListener("keydown", unmute, options);
    window.addEventListener("touchstart", unmute, options);
    window.addEventListener("wheel", unmute, options);
    return () => {
      window.removeEventListener("pointerdown", unmute);
      window.removeEventListener("keydown", unmute);
      window.removeEventListener("touchstart", unmute);
      window.removeEventListener("wheel", unmute);
    };
  }, [unlocked, soundPreference]);

  const togglePause = useCallback(() => {
    setUnlocked(true);
    setEverPlayed(true);
    setPausedAt((frozen) => {
      if (frozen === null) return offset;
      // Resume where it stopped by back-dating the start of the song.
      setPosition({ slot, startedAtMs: Date.now() - frozen * 1000 });
      return null;
    });
  }, [offset, slot]);

  const step = useCallback(
    (delta: number) =>
      setPosition((current) => {
        setPausedAt(null); // moving tracks always resumes playback
        return { slot: Math.max(0, current.slot + delta), startedAtMs: Date.now() };
      }),
    [],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "BUTTON", "A"].includes(target.tagName)) return;
      if (event.code === "Space") {
        event.preventDefault();
        togglePause();
      }
      if (event.key.toLowerCase() === "m") setMutedOverride(!muted);
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, togglePause, muted]);

  return (
    <>
      <SpinningFavicon spinning={audible && !muted && pausedAt === null} />

      <section
        className="relative isolate h-[100dvh] overflow-hidden bg-stage font-sans"
        aria-label={`${SITE.name}, now playing ${track.title}`}
      >
        <Scene initialPhase={initialPhase} activePhase={overridePhase ?? livePhase}>
          <YoutubeAudio
            videoId={track.id}
            offset={offset}
            offsetAtMs={now}
            muted={muted}
            paused={pausedAt !== null}
            volume={70}
            onPlaying={() => {
              setAudible(true);
              setFailed(false);
            }}
            onAutoplayBlocked={() => setMutedOverride(true)}
            onEnded={() => {
              // The upload's real length is the authority, not the duration we
              // scraped. When the video actually finishes, move on: otherwise
              // the lower third keeps naming a song whose audio already stopped.
              setPausedAt(null);
              setPosition({ slot: slot + 1, startedAtMs: Date.now() });
            }}
            onError={() => setFailed(true)}
          />
        </Scene>

        {/* Just enough falloff at the edges for the overlaid type to hold. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 room-vignette" />

        <Chrome
          presence={presence}
          currentPhase={overridePhase ?? livePhase}
          onSelectPhase={(phase) => setOverridePhase(phase)}
        />

        <Player
          track={track}
          nextTitle={nextTrack.title}
          offset={offset}
          progress={progress}
          muted={muted}
          paused={pausedAt !== null}
          isBreak={current.isBreak}
          everPlayed={everPlayed}
          queue={queue}
          onJump={jumpTo}
          breaks={breaks}
          onToggleBreaks={() => setBreaks((b) => !b)}
          failed={failed}
          onTogglePause={togglePause}
          onPrev={() => step(-1)}
          onNext={() => step(1)}
          onToggleSound={() => {
            const next = !muted;
            setMutedOverride(next);
            // Only a deliberate press is remembered. Being refused autoplay is
            // the browser's decision, not the listener's.
            setSoundPreference(next ? "off" : "on");
          }}
        />
      </section>

      {!muted && !audible && <span className="sr-only">Starting playback</span>}
    </>
  );
}

/** Keyed by video id by its parent, so the fallback resets without an effect. */
function Frame({ track }: { track: Track }) {
  const [src, setSrc] = useState(still(track));

  return (
    <Image
      src={src}
      alt={`Still from the video for ${track.title}`}
      fill
      priority
      unoptimized
      sizes="480px"
      className="object-cover saturate-[1.15] contrast-[1.05]"
      onError={() => setSrc(stillFallback(track))}
      onLoad={(event) => {
        if (event.currentTarget.naturalWidth <= 320) setSrc(stillFallback(track));
      }}
    />
  );
}

function Chrome({
  presence,
  currentPhase,
  onSelectPhase,
}: {
  presence: ReturnType<typeof usePresence>;
  currentPhase: Phase;
  onSelectPhase: (phase: Phase) => void;
}) {
  const [ist, setIst] = useState<string | null>(null);

  useEffect(() => {
    const format = () =>
      setIst(
        new Intl.DateTimeFormat("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        }).format(new Date()),
      );
    format();
    const timer = window.setInterval(format, 10_000);
    return () => window.clearInterval(timer);
  }, []);

  const phases: Array<{ id: Phase; label: string; icon: React.ReactNode }> = useMemo(
    () => [
      { id: "morning", label: "Morning", icon: <CloudSun size={13} weight="bold" /> },
      { id: "afternoon", label: "Afternoon", icon: <Sun size={13} weight="bold" /> },
      { id: "evening", label: "Evening", icon: <SunDim size={13} weight="bold" /> },
      { id: "night", label: "Night", icon: <Moon size={13} weight="bold" /> },
    ],
    [],
  );

  return (
    <>
      <div className="absolute left-5 top-5 z-20 flex items-center gap-3 sm:left-7 sm:top-6">
        <span className="font-mono text-xs font-semibold tabular-nums text-white/90 drop-shadow-[0_1px_8px_rgba(0,0,0,0.95)]">
          {ist ?? " "} IST
        </span>
      </div>

      {/* 4 Daylight Phase Switcher Bar */}
      <div className="absolute left-1/2 top-5 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/12 bg-black/45 p-1 shadow-[0_4px_20px_rgba(0,0,0,0.4)] backdrop-blur-md sm:top-6">
        {phases.map((p) => {
          const isActive = currentPhase === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPhase(p.id)}
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-all ${
                isActive
                  ? "bg-white text-black shadow-sm"
                  : "text-white/70 hover:bg-white/15 hover:text-white"
              }`}
              title={`Switch room view to ${p.label}`}
            >
              {p.icon}
              <span className="hidden sm:inline">{p.label}</span>
            </button>
          );
        })}
      </div>

      <div className="absolute right-5 top-5 z-20 flex items-center gap-3 sm:right-7 sm:top-6">
        {presence.status === "live" && (
          <div
            className="flex items-center gap-2 rounded-full border border-white/10 bg-black/30 px-3 py-1 text-[12px] font-medium text-white backdrop-blur-md"
            aria-live="polite"
          >
            <span className="h-[7px] w-[7px] rounded-full bg-[#5fd18a] shadow-[0_0_10px_rgba(95,209,138,0.85)]" />
            <span className="font-mono tabular-nums text-white/90">
              {presence.count.toLocaleString("en-IN")}
            </span>
          </div>
        )}

        <a
          href={SITE.spotifyPlaylist}
          target="_blank"
          rel="noreferrer noopener"
          className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md transition hover:bg-white/30"
        >
          Spotify
          <ArrowUpRight size={11} weight="bold" />
        </a>
      </div>

      <Nostalgia />
    </>
  );
}

/**
 * The player: one translucent pill holding cover, song title/artist, transport, progress bar.
 */
function Player({
  track,
  nextTitle,
  offset,
  progress,
  muted,
  paused,
  isBreak,
  everPlayed,
  queue,
  onJump,
  breaks,
  onToggleBreaks,
  failed,
  onTogglePause,
  onPrev,
  onNext,
  onToggleSound,
}: {
  track: Track;
  nextTitle: string;
  offset: number;
  progress: number;
  muted: boolean;
  paused: boolean;
  isBreak: boolean;
  everPlayed: boolean;
  queue: Array<{ slot: number; track: Track; isBreak: boolean }>;
  onJump: (slot: number) => void;
  breaks: boolean;
  onToggleBreaks: () => void;
  failed: boolean;
  onTogglePause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleSound: () => void;
}) {
  const [showQueue, setShowQueue] = useState(false);

  return (
    <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col items-center px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-8">
      {showQueue && (
        <div className="mb-2 w-full max-w-[440px] max-h-[46dvh] overflow-y-auto overscroll-contain rounded-[24px] border border-white/15 bg-black/65 p-1.5 shadow-[0_20px_60px_rgba(0,0,0,0.65)] backdrop-blur-2xl">
          <p className="px-2.5 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/45">
            Up next
          </p>
          <ul>
            {queue.map((item) => (
              <li key={item.slot}>
                <button
                  type="button"
                  onClick={() => {
                    onJump(item.slot);
                    setShowQueue(false);
                  }}
                  className="flex w-full items-baseline gap-2.5 rounded-[16px] px-2.5 py-2 text-left transition hover:bg-white/10 active:scale-[0.99]"
                >
                  <span className="w-9 shrink-0 font-mono text-[10px] tabular-nums text-white/35">
                    {formatClock(item.track.seconds)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] text-white">
                      {item.track.title}
                    </span>
                    <span className="block truncate text-[10.5px] text-white/50">
                      {item.isBreak ? "Bade Chote · break" : item.track.artist}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="w-full max-w-[440px] rounded-[24px] border border-white/15 bg-black/50 p-3.5 shadow-[0_20px_60px_rgba(0,0,0,0.65)] backdrop-blur-2xl">
        <div className="flex items-center gap-3">
          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-[12px] bg-black/60 shadow-inner">
            <Frame key={track.id} track={track} />
          </div>

          <div key={track.id} className="min-w-0 flex-1 animate-rise">
            <p className="truncate text-[14px] font-bold leading-snug tracking-tight text-white drop-shadow-sm">
              {track.title}
            </p>
            <p className="mt-0.5 truncate text-[11.5px] font-medium leading-tight text-white/70">
              {isBreak ? "Bade Chote · break" : track.artist}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous song"
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/80 transition hover:bg-white/15 hover:text-white active:scale-95"
            >
              <SkipBack size={16} weight="fill" />
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              aria-label={paused ? "Play" : "Pause"}
              className={`flex h-9 w-9 items-center justify-center rounded-full bg-white text-black shadow-md transition hover:scale-105 active:scale-95 ${
                everPlayed ? "" : "ring-4 ring-white/30"
              }`}
            >
              {paused ? (
                <Play size={16} weight="fill" />
              ) : (
                <Pause size={16} weight="fill" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              aria-label="Next song"
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/80 transition hover:bg-white/15 hover:text-white active:scale-95"
            >
              <SkipForward size={16} weight="fill" />
            </button>

            <button
              type="button"
              onClick={() => setShowQueue((open) => !open)}
              aria-expanded={showQueue}
              aria-label={showQueue ? "Hide upcoming songs" : "Show upcoming songs"}
              title="Up next"
              className={`flex h-8 w-8 items-center justify-center rounded-full transition active:scale-95 ${
                showQueue ? "bg-white text-black" : "text-white/60 hover:text-white"
              }`}
            >
              <ListBullets size={15} weight="bold" />
            </button>

            <button
              type="button"
              onClick={onToggleBreaks}
              aria-pressed={breaks}
              aria-label={breaks ? "Turn off breaks between songs" : "Play Bade Chote between songs"}
              title={breaks ? "Breaks on" : "Breaks off"}
              className={`ml-1 flex h-8 items-center rounded-full px-2 text-[9px] font-bold uppercase tracking-[0.1em] transition active:scale-95 ${
                breaks ? "bg-white text-black" : "text-white/55 hover:text-white"
              }`}
            >
              BC
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              aria-pressed={!muted}
              aria-label={muted ? "Turn sound on" : "Mute"}
              className="ml-0.5 flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition hover:bg-white/15 hover:text-white active:scale-95"
            >
              {muted ? (
                <SpeakerSimpleSlash size={16} weight="fill" />
              ) : (
                <SpeakerSimpleHigh size={16} weight="fill" />
              )}
            </button>
          </div>
        </div>

        <div
          className="mt-3.5 h-[4px] w-full overflow-hidden rounded-full bg-white/15"
          role="progressbar"
          aria-label={`${track.title} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-300 via-white to-sky-300 transition-[width] duration-500 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-2 flex items-center justify-between gap-3 font-mono text-[10.5px] font-medium tabular-nums text-white/60">
          <span>
            {formatClock(offset)} / {formatClock(track.seconds)}
          </span>
          <span className="truncate text-white/50">
            {failed ? "Skipping unavailable track" : `Up next: ${nextTitle}`}
          </span>
        </div>
      </div>
    </div>
  );
}
