import { ImageResponse } from "next/og";

// The picture shown when a Servo link is shared, unless a page has its own (a pro's photo, a room).
export const alt = "Servo: book local pros and rent rooms";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "linear-gradient(135deg, #6041A5 0%, #4A2F86 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 76,
              height: 76,
              borderRadius: 20,
              background: "#ffffff",
              color: "#6041A5",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 52,
              fontWeight: 800,
            }}
          >
            S
          </div>
          <div style={{ fontSize: 56, fontWeight: 800 }}>Servo</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.1 }}>Book local pros. Rent a room.</div>
          <div style={{ fontSize: 32, opacity: 0.85 }}>Real reviews, prices up front, verified pros and hosts.</div>
        </div>
        <div style={{ fontSize: 26, opacity: 0.7 }}>Find. Book. Done.</div>
      </div>
    ),
    size,
  );
}
