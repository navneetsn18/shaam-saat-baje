import { ImageResponse } from "next/og";
import { SITE } from "@/lib/site";
import { TRACKS, TOTAL_SECONDS } from "@/lib/schedule";

export const alt = `${SITE.name} - non-stop Bollywood music channel`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  const hours = Math.round(TOTAL_SECONDS / 3600);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0b0b0d",
          color: "#f4f2ee",
          padding: 72,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, color: "#ffb020" }}>
          <div style={{ width: 14, height: 14, borderRadius: 999, background: "#ffb020" }} />
          <div style={{ fontSize: 22, letterSpacing: 6, textTransform: "uppercase" }}>On air</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 104, fontWeight: 600, letterSpacing: -3, lineHeight: 1 }}>
            {SITE.name}
          </div>
          <div style={{ marginTop: 24, fontSize: 34, color: "#a3a09a", maxWidth: 880 }}>
            Non-stop Bollywood, synced to the clock. Everyone hears the same song at the same
            second.
          </div>
        </div>

        <div style={{ display: "flex", gap: 40, fontSize: 24, color: "#a3a09a" }}>
          <span>{TRACKS.length} songs</span>
          <span>{hours} hour rotation</span>
          <span>No skip button</span>
        </div>
      </div>
    ),
    size,
  );
}
