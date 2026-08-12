"use client";

import { useEffect, useRef } from "react";

/**
 * A CD spinning in the browser tab.
 *
 * An animated GIF will not do this: only Firefox ever animated GIF favicons,
 * so the portable way is to draw each frame to a canvas and swap the icon's
 * href. The disc is drawn rather than loaded, so it costs no request.
 *
 * It turns only while sound is actually coming out, which makes the tab icon a
 * genuine status light: if it is still, the channel is muted or paused.
 */

const SIZE = 32;
const FPS = 12;

function drawDisc(ctx: CanvasRenderingContext2D, angle: number) {
  const c = SIZE / 2;
  ctx.clearRect(0, 0, SIZE, SIZE);

  // Body of the disc.
  ctx.beginPath();
  ctx.arc(c, c, c - 1, 0, Math.PI * 2);
  ctx.fillStyle = "#15161a";
  ctx.fill();

  /*
   * The sheen. A conic gradient rotated each frame is what reads as "spinning":
   * the disc is a circle, so without an asymmetric highlight travelling round
   * it, rotation would be invisible.
   */
  const sheen = ctx.createConicGradient(angle, c, c);
  sheen.addColorStop(0, "rgba(255,120,180,0.9)");
  sheen.addColorStop(0.15, "rgba(120,200,255,0.85)");
  sheen.addColorStop(0.3, "rgba(140,255,190,0.8)");
  sheen.addColorStop(0.45, "rgba(255,225,130,0.85)");
  sheen.addColorStop(0.6, "rgba(255,130,150,0.8)");
  sheen.addColorStop(0.78, "rgba(150,160,255,0.85)");
  sheen.addColorStop(1, "rgba(255,120,180,0.9)");

  ctx.beginPath();
  ctx.arc(c, c, c - 2.5, 0, Math.PI * 2);
  ctx.strokeStyle = sheen;
  ctx.lineWidth = 7;
  ctx.stroke();

  // Inner ring and spindle hole.
  ctx.beginPath();
  ctx.arc(c, c, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = "#0d0e11";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(c, c, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = "#f4f1ea";
  ctx.fill();
}

export function SpinningFavicon({ spinning }: { spinning: boolean }) {
  const angleRef = useRef(0);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx || typeof ctx.createConicGradient !== "function") return;

    // Reuse one link element rather than appending a new one per frame.
    let link = document.querySelector<HTMLLinkElement>("link#dynamic-icon");
    if (!link) {
      link = document.createElement("link");
      link.id = "dynamic-icon";
      link.rel = "icon";
      document.head.appendChild(link);
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const paint = () => {
      drawDisc(ctx, angleRef.current);
      link.href = canvas.toDataURL("image/png");
    };

    paint();
    if (!spinning || reduced) return;

    const timer = window.setInterval(() => {
      angleRef.current = (angleRef.current + Math.PI / 9) % (Math.PI * 2);
      paint();
    }, 1000 / FPS);

    return () => window.clearInterval(timer);
  }, [spinning]);

  return null;
}
