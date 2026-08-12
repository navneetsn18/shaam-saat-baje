"use client";

import { useEffect, useRef } from "react";

/**
 * The transport, and now also the picture: the YouTube player sits inside the
 * drawn television rather than offscreen, so the set shows the actual video.
 *
 * It is pinned to the lowest quality on purpose. The screen is a couple of
 * hundred pixels wide inside an SVG, nobody is reading detail in it, and a
 * small stream starts faster and costs the listener far less bandwidth for what
 * is really a radio.
 *
 * The component never decides what to play. It is told a video id and the
 * offset the schedule says we should be at, and its whole job is to keep the
 * player within DRIFT_TOLERANCE of that.
 */

type Props = {
  videoId: string;
  /** Seconds into the track, per the broadcast clock, at `offsetAtMs`. */
  offset: number;
  offsetAtMs: number;
  muted: boolean;
  /** Frozen by the listener; the player must stop rather than run on silently. */
  paused: boolean;
  volume: number;
  /** Called once the player has actually produced audio. */
  onPlaying: () => void;
  /** The browser refused audible autoplay, so the page fell back to muted. */
  onAutoplayBlocked: () => void;
  /** The upload finished, which is the only reliable end-of-song signal. */
  onEnded: () => void;
  onError: () => void;
};

const DRIFT_TOLERANCE = 2.5;

/** "small" is 240p. `tiny` exists but is refused for most uploads. */
const QUALITY = "small";

type YTPlayer = {
  loadVideoById: (opts: {
    videoId: string;
    startSeconds: number;
    suggestedQuality?: string;
  }) => void;
  cueVideoById: (opts: {
    videoId: string;
    startSeconds: number;
    suggestedQuality?: string;
  }) => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  playVideo: () => void;
  pauseVideo: () => void;
  setPlaybackQuality: (quality: string) => void;
  getPlayerState: () => number;
  mute: () => void;
  unMute: () => void;
  setVolume: (volume: number) => void;
  destroy: () => void;
};

declare global {
  interface Window {
    YT?: {
      Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer;
      PlayerState: { PLAYING: number; ENDED: number };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

/** The API script is a singleton; a second <script> tag resets the first player. */
let apiPromise: Promise<void> | null = null;

function loadApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (apiPromise) return apiPromise;

  apiPromise = new Promise<void>((resolve) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve();
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    document.head.appendChild(script);
  });
  return apiPromise;
}

export function YoutubeAudio({
  videoId,
  offset,
  offsetAtMs,
  muted,
  paused,
  volume,
  onPlaying,
  onAutoplayBlocked,
  onEnded,
  onError,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const readyRef = useRef(false);
  const loadedIdRef = useRef<string | null>(null);

  // The player is built once and then fed. These refs let the long-lived
  // effects below read current props without tearing the iframe down, and they
  // are written after render rather than during it.
  const handlers = useRef({ onPlaying, onError, onAutoplayBlocked, onEnded });
  const pausedRef = useRef(paused);
  const mutedRef = useRef(muted);
  /** Set once the player has genuinely reached PLAYING at least once. */
  const startedRef = useRef(false);
  /** The song the page is currently claiming to play, always current. */
  const desiredIdRef = useRef(videoId);
  const expected = useRef(() => offset + (Date.now() - offsetAtMs) / 1000);

  useEffect(() => {
    handlers.current = { onPlaying, onError, onAutoplayBlocked, onEnded };
    pausedRef.current = paused;
    mutedRef.current = muted;
    desiredIdRef.current = videoId;
    expected.current = () => offset + (Date.now() - offsetAtMs) / 1000;
  });

  useEffect(() => {
    let cancelled = false;

    loadApi().then(() => {
      if (cancelled || !hostRef.current || !window.YT) return;

      playerRef.current = new window.YT.Player(hostRef.current, {
        host: "https://www.youtube.com",
        width: "100%",
        height: "100%",
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
// ponytail: origin is set by the iframe API itself; passing it by hand breaks
// preview deployments, whose host differs from NEXT_PUBLIC_SITE_URL.
        },
        events: {
          onReady: () => {
            readyRef.current = true;
            const player = playerRef.current;
            if (!player) return;
            // Start muted so autoplay is allowed; the UI trades that for sound
            // on the first gesture.
            /*
             * Try for sound straight away. Autoplay with audio is only allowed
             * when the browser already trusts the site, so this succeeds for
             * anyone who has played it before and is refused otherwise. Muting
             * pre-emptively would give that up for everybody; asking and
             * falling back costs a second and keeps it for the people who can
             * have it.
             */
            if (mutedRef.current) player.mute();
            else player.unMute();
            player.setVolume(volume);
            /*
             * Load whatever the page wants *now*, not the `videoId` captured
             * when this effect ran. The iframe API takes a moment to become
             * ready, and the shuffle picks its running order on hydration, so
             * the song almost always changes in between. Reading the stale
             * closure here is what made the lower third name one song while a
             * different one played.
             */
            const wanted = desiredIdRef.current;
            /*
             * The page arrives paused, so the video is cued rather than loaded:
             * it is fetched and ready but silent until the listener presses
             * play. Every browser allows audible playback that starts from a
             * real gesture, which is why arriving paused is more reliable than
             * any amount of coaxing the autoplay policy.
             */
            const start = { videoId: wanted, startSeconds: expected.current(), suggestedQuality: QUALITY };
            if (pausedRef.current) player.cueVideoById(start);
            else player.loadVideoById(start);
            player.setPlaybackQuality(QUALITY);
            loadedIdRef.current = wanted;

            /*
             * A refusal is silent: the player simply never reaches PLAYING.
             * But neither does a slow load, so checking once and giving up
             * muted a page that the browser would have let through. Nudge it a
             * few times over five seconds and only concede if it never starts.
             */
            if (!mutedRef.current && !pausedRef.current) {
              const attempts = [1200, 2600, 4200, 6000];
              attempts.forEach((delay, i) => {
                window.setTimeout(() => {
                  const p = playerRef.current;
                  if (!p || startedRef.current || mutedRef.current) return;
                  if (i < attempts.length - 1) {
                    // Still early: ask again rather than assume refusal.
                    p.unMute();
                    p.playVideo();
                    return;
                  }
                  p.mute();
                  p.playVideo();
                  handlers.current.onAutoplayBlocked();
                }, delay);
              });
            }
          },
          onStateChange: (event: { data: number }) => {
            if (event.data === window.YT?.PlayerState.ENDED) handlers.current.onEnded();
            if (event.data === window.YT?.PlayerState.PLAYING) {
              startedRef.current = true;
              // Re-assert here too: YouTube can upgrade quality once it has
              // measured the connection.
              playerRef.current?.setPlaybackQuality(QUALITY);
              handlers.current.onPlaying();
            }
          },
          onError: () => handlers.current.onError(),
        },
      });
    });

    return () => {
      cancelled = true;
      playerRef.current?.destroy();
      playerRef.current = null;
      readyRef.current = false;
      loadedIdRef.current = null;
    };
    // Built once. Track changes and volume changes are handled by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A new song on the schedule: load it at the offset the schedule demands.
  // While the player is still starting up this does nothing on purpose; onReady
  // reads desiredIdRef and picks up whatever the latest song is.
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !readyRef.current || loadedIdRef.current === videoId) return;
    const start = { videoId, startSeconds: expected.current(), suggestedQuality: QUALITY };
    if (pausedRef.current) player.cueVideoById(start);
    else player.loadVideoById(start);
    player.setPlaybackQuality(QUALITY);
    loadedIdRef.current = videoId;
  }, [videoId]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player || !readyRef.current) return;
    if (paused) player.pauseVideo();
    else player.playVideo();
  }, [paused]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player || !readyRef.current) return;
    if (muted) {
      player.mute();
    } else {
      player.unMute();
      player.setVolume(volume);
      // Safari needs the explicit nudge when sound is enabled by a gesture.
      if (!paused) player.playVideo();
    }
  }, [muted, volume, paused]);

  /*
   * Drift correction. A throttled tab, a stalled buffer, or a device waking
   * from sleep all leave the player behind the schedule. Every few seconds,
   * compare and seek if the gap is audible.
   */
  useEffect(() => {
    const correct = () => {
      const player = playerRef.current;
      if (!player || !readyRef.current || loadedIdRef.current !== videoId) return;
      if (pausedRef.current) return;
      const drift = expected.current() - player.getCurrentTime();
      if (Math.abs(drift) > DRIFT_TOLERANCE) player.seekTo(expected.current(), true);
    };

    const timer = window.setInterval(correct, 5_000);
    document.addEventListener("visibilitychange", correct);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", correct);
    };
  }, [videoId]);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden bg-black">
      {/*
       * A 16:9 video inside a squarer tube letterboxes, and black bars drawn
       * across a painted television read as a bug. Over-scaling fills the glass
       * and loses the edges instead, which is what a real set did anyway.
       */}
      <div
        ref={hostRef}
        className="absolute left-1/2 top-1/2 h-full w-full -translate-x-1/2 -translate-y-1/2 scale-[1.45] [&>iframe]:h-full [&>iframe]:w-full [&>iframe]:border-0"
      />
    </div>
  );
}
