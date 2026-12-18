import { ImageResponse } from "next/og";

export const alt = "Toolyconvert Leads: find local business leads and contact them";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const SQUARES = ["#1d9e75", "#d85a30", "#ba7517", "#7f77dd"];

/** Share image for links on WhatsApp, LinkedIn, X and Facebook. */
export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        background: "#FAF9F5",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <div style={{ display: "flex", flexWrap: "wrap", width: 64, height: 64, gap: 6 }}>
          {SQUARES.map((c) => (
            <div key={c} style={{ width: 29, height: 29, borderRadius: 7, background: c }} />
          ))}
        </div>
        <div style={{ fontSize: 40, fontWeight: 800, color: "#111216", display: "flex" }}>
          Toolyconvert<span style={{ color: "#1d9e75", marginLeft: 10 }}>Leads</span>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ fontSize: 68, fontWeight: 800, color: "#111216", lineHeight: 1.05, letterSpacing: -2 }}>
          Find local businesses in any city and contact them in one click
        </div>
        <div style={{ fontSize: 30, color: "#4B4F5C" }}>
          Public phones, emails, WhatsApp · Excel export · 25 free credits
        </div>
      </div>
      <div style={{ display: "flex", fontSize: 24, color: "#1d9e75", fontWeight: 700 }}>leads.toolyconvert.com</div>
    </div>,
    size,
  );
}
