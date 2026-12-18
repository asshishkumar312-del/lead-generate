import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const SQUARES = ["#1d9e75", "#d85a30", "#ba7517", "#7f77dd"];

/** Home-screen icon: the logo's four squares on white. */
export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexWrap: "wrap",
        alignContent: "center",
        justifyContent: "center",
        gap: 10,
        padding: 30,
        background: "#ffffff",
      }}
    >
      {SQUARES.map((color) => (
        <div key={color} style={{ width: 55, height: 55, borderRadius: 15, background: color }} />
      ))}
    </div>,
    size,
  );
}
