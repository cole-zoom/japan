import { ImageResponse } from "next/og";
import { SAKURA_PETAL } from "@/components/Sakura";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iOS home-screen icon: the sakura on a soft pink tile (iOS rounds the corners itself).
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#fdf2f8" }}>
        <svg width="140" height="140" viewBox="0 0 64 64">
          {[0, 72, 144, 216, 288].map((r) => (
            <path key={r} d={SAKURA_PETAL} fill="#f9a8d4" stroke="#f472b6" strokeWidth="1.6" strokeLinejoin="round" transform={`rotate(${r} 32 32)`} />
          ))}
          {[36, 108, 180, 252, 324].map((r) => (
            <g key={r} transform={`rotate(${r} 32 32)`}>
              <line x1="32" y1="32" x2="32" y2="24.5" stroke="#db2777" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="32" cy="23.8" r="1.5" fill="#db2777" />
            </g>
          ))}
          <circle cx="32" cy="32" r="3.6" fill="#fdf2f8" stroke="#db2777" strokeWidth="1.4" />
        </svg>
      </div>
    ),
    size,
  );
}
